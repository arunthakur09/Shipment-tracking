import { Hono } from 'hono'
import { cors } from 'hono/cors'

type Bindings = { DB: D1Database }
const shipments = new Hono<{ Bindings: Bindings }>()

shipments.use('*', cors())

function generateTrackingNumber(): string {
  const ts = Date.now().toString().slice(-6)
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `TRK-${ts}${rand}`
}

const VALID_STATUSES = ['pending', 'processing', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned']
const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent']

// GET all shipments (with optional filters)
shipments.get('/', async (c) => {
  const { DB } = c.env
  const status = c.req.query('status')
  const search = c.req.query('search')
  const customer_id = c.req.query('customer_id')
  const priority = c.req.query('priority')
  const carrier = c.req.query('carrier')
  const from_date = c.req.query('from_date')
  const to_date = c.req.query('to_date')

  let query = `
    SELECT s.*, c.name as customer_name, c.email as customer_email, c.company as customer_company
    FROM shipments s
    LEFT JOIN customers c ON c.id = s.customer_id
    WHERE 1=1
  `
  const bindings: any[] = []

  if (status && status !== 'all') { query += ' AND s.status = ?'; bindings.push(status) }
  if (customer_id) { query += ' AND s.customer_id = ?'; bindings.push(customer_id) }
  if (priority && priority !== 'all') { query += ' AND s.priority = ?'; bindings.push(priority) }
  if (carrier) { query += ' AND s.carrier = ?'; bindings.push(carrier) }
  if (from_date) { query += ' AND DATE(s.created_at) >= ?'; bindings.push(from_date) }
  if (to_date) { query += ' AND DATE(s.created_at) <= ?'; bindings.push(to_date) }
  if (search) {
    query += ' AND (s.tracking_number LIKE ? OR c.name LIKE ? OR s.origin LIKE ? OR s.destination LIKE ? OR s.reference_number LIKE ?)'
    const like = `%${search}%`
    bindings.push(like, like, like, like, like)
  }

  query += ' ORDER BY CASE s.priority WHEN \'urgent\' THEN 1 WHEN \'high\' THEN 2 WHEN \'medium\' THEN 3 ELSE 4 END, s.created_at DESC'

  const { results } = await DB.prepare(query).bind(...bindings).all()
  return c.json(results)
})

// GET stats summary
shipments.get('/stats/summary', async (c) => {
  const { DB } = c.env

  const [total, byStatus, byPriority, byCarrier, recent, overdueResult, deliveryRateResult, monthlyResult] = await Promise.all([
    DB.prepare('SELECT COUNT(*) as total FROM shipments').first(),
    DB.prepare('SELECT status, COUNT(*) as count FROM shipments GROUP BY status').all(),
    DB.prepare('SELECT priority, COUNT(*) as count FROM shipments GROUP BY priority').all(),
    DB.prepare('SELECT carrier, COUNT(*) as count, SUM(CASE WHEN status=\'delivered\' THEN 1 ELSE 0 END) as delivered FROM shipments GROUP BY carrier ORDER BY count DESC').all(),
    DB.prepare(`
      SELECT s.*, c.name as customer_name
      FROM shipments s LEFT JOIN customers c ON c.id = s.customer_id
      ORDER BY s.updated_at DESC LIMIT 8
    `).all(),
    DB.prepare(`SELECT COUNT(*) as count FROM shipments WHERE estimated_delivery < DATE('now') AND status NOT IN ('delivered','failed','returned')`).first(),
    DB.prepare(`SELECT ROUND(SUM(CASE WHEN status='delivered' THEN 1.0 ELSE 0 END) / COUNT(*) * 100, 1) as rate FROM shipments`).first(),
    DB.prepare(`
      SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as total,
        SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) as delivered
      FROM shipments
      GROUP BY month ORDER BY month DESC LIMIT 6
    `).all()
  ])

  return c.json({
    total: (total as any)?.total ?? 0,
    byStatus: byStatus.results,
    byPriority: byPriority.results,
    byCarrier: byCarrier.results,
    recent: recent.results,
    overdue: (overdueResult as any)?.count ?? 0,
    deliveryRate: (deliveryRateResult as any)?.rate ?? 0,
    monthly: monthlyResult.results.reverse()
  })
})

// GET analytics
shipments.get('/analytics', async (c) => {
  const { DB } = c.env

  const [byCarrier, byService, monthly, avgDelivery] = await Promise.all([
    DB.prepare(`SELECT carrier, COUNT(*) as count, SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) as delivered,
      ROUND(SUM(CASE WHEN status='delivered' THEN 1.0 ELSE 0 END)/COUNT(*)*100,1) as rate
      FROM shipments GROUP BY carrier ORDER BY count DESC`).all(),
    DB.prepare(`SELECT service_type, COUNT(*) as count FROM shipments GROUP BY service_type ORDER BY count DESC`).all(),
    DB.prepare(`SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as total,
      SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) as delivered
      FROM shipments GROUP BY month ORDER BY month ASC LIMIT 12`).all(),
    DB.prepare(`SELECT ROUND(AVG(JULIANDAY(actual_delivery) - JULIANDAY(created_at)),1) as avg_days
      FROM shipments WHERE actual_delivery IS NOT NULL`).first()
  ])

  return c.json({
    byCarrier: byCarrier.results,
    byService: byService.results,
    monthly: monthly.results,
    avgDeliveryDays: (avgDelivery as any)?.avg_days ?? null
  })
})

// GET single shipment with events
shipments.get('/:id', async (c) => {
  const id = c.req.param('id')
  const { DB } = c.env

  const shipment = await DB.prepare(`
    SELECT s.*, c.name as customer_name, c.email as customer_email,
           c.phone as customer_phone, c.company as customer_company, c.address as customer_address
    FROM shipments s
    LEFT JOIN customers c ON c.id = s.customer_id
    WHERE s.id = ? OR s.tracking_number = ?
  `).bind(id, id).first()

  if (!shipment) return c.json({ error: 'Shipment not found' }, 404)

  const { results: events } = await DB.prepare(
    'SELECT * FROM shipment_events WHERE shipment_id = ? ORDER BY timestamp ASC'
  ).bind((shipment as any).id).all()

  return c.json({ ...shipment, events })
})

// CREATE shipment
shipments.post('/', async (c) => {
  const { DB } = c.env
  const body = await c.req.json()
  const {
    customer_id, origin, destination, carrier, service_type,
    weight, dimensions, description, notes, estimated_delivery,
    priority, is_fragile, insurance_value, reference_number
  } = body

  if (!customer_id || !origin || !destination || !carrier) {
    return c.json({ error: 'customer_id, origin, destination, carrier are required' }, 400)
  }

  const tracking_number = generateTrackingNumber()
  const prio = VALID_PRIORITIES.includes(priority) ? priority : 'medium'

  const result = await DB.prepare(`
    INSERT INTO shipments
      (tracking_number, customer_id, origin, destination, carrier, service_type,
       weight, dimensions, description, notes, estimated_delivery, status,
       priority, is_fragile, insurance_value, reference_number)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)
  `).bind(
    tracking_number, customer_id, origin, destination, carrier,
    service_type || 'standard', weight || null, dimensions || null,
    description || null, notes || null, estimated_delivery || null,
    prio, is_fragile ? 1 : 0, insurance_value || null, reference_number || null
  ).run()

  const shipmentId = result.meta.last_row_id

  await DB.prepare(
    `INSERT INTO shipment_events (shipment_id, status, location, description)
     VALUES (?, 'pending', ?, 'Shipment created and label generated')`
  ).bind(shipmentId, origin).run()

  // Create notification
  await DB.prepare(
    `INSERT INTO notifications (type, title, message, shipment_id) VALUES ('info', 'New Shipment Created', ?, ?)`
  ).bind(`Shipment ${tracking_number} created from ${origin} to ${destination}`, shipmentId).run()

  return c.json({ id: shipmentId, tracking_number, status: 'pending', priority: prio }, 201)
})

// UPDATE shipment
shipments.put('/:id', async (c) => {
  const id = c.req.param('id')
  const { DB } = c.env
  const body = await c.req.json()
  const {
    origin, destination, carrier, service_type, weight, dimensions,
    description, notes, estimated_delivery, priority, is_fragile,
    insurance_value, reference_number
  } = body

  const existing = await DB.prepare('SELECT id FROM shipments WHERE id = ?').bind(id).first()
  if (!existing) return c.json({ error: 'Shipment not found' }, 404)

  const prio = VALID_PRIORITIES.includes(priority) ? priority : 'medium'

  await DB.prepare(`
    UPDATE shipments SET
      origin=?, destination=?, carrier=?, service_type=?,
      weight=?, dimensions=?, description=?, notes=?, estimated_delivery=?,
      priority=?, is_fragile=?, insurance_value=?, reference_number=?,
      updated_at=CURRENT_TIMESTAMP
    WHERE id=?
  `).bind(
    origin, destination, carrier, service_type || 'standard',
    weight || null, dimensions || null, description || null,
    notes || null, estimated_delivery || null,
    prio, is_fragile ? 1 : 0, insurance_value || null, reference_number || null, id
  ).run()

  return c.json({ id, success: true })
})

// UPDATE shipment status
shipments.patch('/:id/status', async (c) => {
  const id = c.req.param('id')
  const { DB } = c.env
  const { status, location, note } = await c.req.json()

  if (!VALID_STATUSES.includes(status)) return c.json({ error: 'Invalid status' }, 400)

  const existing = await DB.prepare('SELECT * FROM shipments WHERE id = ?').bind(id).first() as any
  if (!existing) return c.json({ error: 'Shipment not found' }, 404)

  const actualDelivery = status === 'delivered' ? new Date().toISOString() : null

  await DB.prepare(`
    UPDATE shipments SET status=?, ${actualDelivery ? 'actual_delivery=?,' : ''} updated_at=CURRENT_TIMESTAMP WHERE id=?
  `).bind(...(actualDelivery ? [status, actualDelivery, id] : [status, id])).run()

  const statusLabels: Record<string, string> = {
    pending: 'Shipment is pending pickup',
    processing: 'Package being processed at warehouse',
    in_transit: 'Package in transit to destination',
    out_for_delivery: 'Out for delivery — arriving today',
    delivered: 'Package delivered successfully',
    failed: 'Delivery attempt failed',
    returned: 'Package returned to sender'
  }

  await DB.prepare(
    `INSERT INTO shipment_events (shipment_id, status, location, description) VALUES (?, ?, ?, ?)`
  ).bind(id, status, location || existing.destination, note || statusLabels[status]).run()

  // Auto-generate notifications for key statuses
  const notifMap: Record<string, { type: string; title: string }> = {
    delivered:        { type: 'success', title: 'Package Delivered' },
    failed:           { type: 'error',   title: 'Delivery Failed' },
    out_for_delivery: { type: 'info',    title: 'Out for Delivery' },
    returned:         { type: 'warning', title: 'Package Returned' }
  }
  if (notifMap[status]) {
    const { type, title } = notifMap[status]
    await DB.prepare(
      `INSERT INTO notifications (type, title, message, shipment_id) VALUES (?, ?, ?, ?)`
    ).bind(type, title, `${existing.tracking_number}: ${note || statusLabels[status]}`, id).run()
  }

  return c.json({ id, status, success: true })
})

// DELETE shipment
shipments.delete('/:id', async (c) => {
  const id = c.req.param('id')
  const { DB } = c.env
  const existing = await DB.prepare('SELECT id FROM shipments WHERE id = ?').bind(id).first()
  if (!existing) return c.json({ error: 'Shipment not found' }, 404)
  await DB.prepare('DELETE FROM shipment_events WHERE shipment_id = ?').bind(id).run()
  await DB.prepare('DELETE FROM notifications WHERE shipment_id = ?').bind(id).run()
  await DB.prepare('DELETE FROM shipments WHERE id = ?').bind(id).run()
  return c.json({ success: true })
})

// BULK operations
shipments.post('/bulk/status', async (c) => {
  const { DB } = c.env
  const { ids, status } = await c.req.json()
  if (!Array.isArray(ids) || !ids.length) return c.json({ error: 'ids array required' }, 400)
  if (!VALID_STATUSES.includes(status)) return c.json({ error: 'Invalid status' }, 400)

  for (const id of ids) {
    await DB.prepare('UPDATE shipments SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(status, id).run()
    await DB.prepare(`INSERT INTO shipment_events (shipment_id, status, location, description) VALUES (?, ?, '', 'Bulk status update')`).bind(id, status).run()
  }

  return c.json({ success: true, updated: ids.length })
})

shipments.post('/bulk/delete', async (c) => {
  const { DB } = c.env
  const { ids } = await c.req.json()
  if (!Array.isArray(ids) || !ids.length) return c.json({ error: 'ids array required' }, 400)

  for (const id of ids) {
    await DB.prepare('DELETE FROM shipment_events WHERE shipment_id = ?').bind(id).run()
    await DB.prepare('DELETE FROM notifications WHERE shipment_id = ?').bind(id).run()
    await DB.prepare('DELETE FROM shipments WHERE id = ?').bind(id).run()
  }

  return c.json({ success: true, deleted: ids.length })
})

// GET notifications
shipments.get('/notifications/all', async (c) => {
  const { DB } = c.env
  const { results } = await DB.prepare(
    'SELECT * FROM notifications ORDER BY created_at DESC LIMIT 50'
  ).all()
  return c.json(results)
})

// MARK notifications read
shipments.patch('/notifications/read', async (c) => {
  const { DB } = c.env
  const { ids } = await c.req.json()
  if (ids && Array.isArray(ids)) {
    for (const id of ids) {
      await DB.prepare('UPDATE notifications SET is_read=1 WHERE id=?').bind(id).run()
    }
  } else {
    await DB.prepare('UPDATE notifications SET is_read=1').run()
  }
  return c.json({ success: true })
})

export default shipments
