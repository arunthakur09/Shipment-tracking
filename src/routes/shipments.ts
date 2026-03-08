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

// GET all shipments (with optional filters)
shipments.get('/', async (c) => {
  const { DB } = c.env
  const status = c.req.query('status')
  const search = c.req.query('search')
  const customer_id = c.req.query('customer_id')

  let query = `
    SELECT s.*, c.name as customer_name, c.email as customer_email, c.company as customer_company
    FROM shipments s
    LEFT JOIN customers c ON c.id = s.customer_id
    WHERE 1=1
  `
  const bindings: any[] = []

  if (status && status !== 'all') {
    query += ' AND s.status = ?'
    bindings.push(status)
  }
  if (customer_id) {
    query += ' AND s.customer_id = ?'
    bindings.push(customer_id)
  }
  if (search) {
    query += ' AND (s.tracking_number LIKE ? OR c.name LIKE ? OR s.origin LIKE ? OR s.destination LIKE ?)'
    const like = `%${search}%`
    bindings.push(like, like, like, like)
  }

  query += ' ORDER BY s.created_at DESC'

  const stmt = DB.prepare(query)
  const { results } = await stmt.bind(...bindings).all()
  return c.json(results)
})

// GET single shipment with events
shipments.get('/:id', async (c) => {
  const id = c.req.param('id')
  const { DB } = c.env

  const shipment = await DB.prepare(`
    SELECT s.*, c.name as customer_name, c.email as customer_email,
           c.phone as customer_phone, c.company as customer_company
    FROM shipments s
    LEFT JOIN customers c ON c.id = s.customer_id
    WHERE s.id = ? OR s.tracking_number = ?
  `).bind(id, id).first()

  if (!shipment) return c.json({ error: 'Shipment not found' }, 404)

  const { results: events } = await DB.prepare(
    'SELECT * FROM shipment_events WHERE shipment_id = ? ORDER BY timestamp ASC'
  ).bind(shipment.id).all()

  return c.json({ ...shipment, events })
})

// CREATE shipment
shipments.post('/', async (c) => {
  const { DB } = c.env
  const body = await c.req.json()
  const {
    customer_id, origin, destination, carrier, service_type,
    weight, dimensions, description, notes, estimated_delivery
  } = body

  if (!customer_id || !origin || !destination || !carrier) {
    return c.json({ error: 'customer_id, origin, destination, carrier are required' }, 400)
  }

  const tracking_number = generateTrackingNumber()

  const result = await DB.prepare(`
    INSERT INTO shipments
      (tracking_number, customer_id, origin, destination, carrier, service_type,
       weight, dimensions, description, notes, estimated_delivery, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
  `).bind(
    tracking_number, customer_id, origin, destination, carrier,
    service_type || 'standard', weight || null, dimensions || null,
    description || null, notes || null, estimated_delivery || null
  ).run()

  const shipmentId = result.meta.last_row_id

  // Create initial event
  await DB.prepare(
    `INSERT INTO shipment_events (shipment_id, status, location, description)
     VALUES (?, 'pending', ?, 'Shipment created and label generated')`
  ).bind(shipmentId, origin).run()

  return c.json({ id: shipmentId, tracking_number, status: 'pending' }, 201)
})

// UPDATE shipment
shipments.put('/:id', async (c) => {
  const id = c.req.param('id')
  const { DB } = c.env
  const body = await c.req.json()
  const {
    origin, destination, carrier, service_type,
    weight, dimensions, description, notes, estimated_delivery
  } = body

  const existing = await DB.prepare('SELECT id FROM shipments WHERE id = ?').bind(id).first()
  if (!existing) return c.json({ error: 'Shipment not found' }, 404)

  await DB.prepare(`
    UPDATE shipments SET
      origin=?, destination=?, carrier=?, service_type=?,
      weight=?, dimensions=?, description=?, notes=?, estimated_delivery=?,
      updated_at=CURRENT_TIMESTAMP
    WHERE id=?
  `).bind(
    origin, destination, carrier, service_type || 'standard',
    weight || null, dimensions || null, description || null,
    notes || null, estimated_delivery || null, id
  ).run()

  return c.json({ id, success: true })
})

// UPDATE shipment status + add event
shipments.patch('/:id/status', async (c) => {
  const id = c.req.param('id')
  const { DB } = c.env
  const { status, location, note } = await c.req.json()

  const validStatuses = ['pending', 'processing', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned']
  if (!validStatuses.includes(status)) {
    return c.json({ error: 'Invalid status' }, 400)
  }

  const existing = await DB.prepare('SELECT * FROM shipments WHERE id = ?').bind(id).first() as any
  if (!existing) return c.json({ error: 'Shipment not found' }, 404)

  const actualDelivery = status === 'delivered' ? new Date().toISOString() : null

  await DB.prepare(`
    UPDATE shipments SET status=?, updated_at=CURRENT_TIMESTAMP
    ${actualDelivery ? ', actual_delivery=?' : ''}
    WHERE id=?
  `).bind(...(actualDelivery ? [status, actualDelivery, id] : [status, id])).run()

  const statusLabels: Record<string, string> = {
    pending: 'Shipment is pending',
    processing: 'Package being processed at warehouse',
    in_transit: 'Package in transit',
    out_for_delivery: 'Out for delivery',
    delivered: 'Package delivered successfully',
    failed: 'Delivery attempt failed',
    returned: 'Package returned to sender'
  }

  await DB.prepare(
    `INSERT INTO shipment_events (shipment_id, status, location, description)
     VALUES (?, ?, ?, ?)`
  ).bind(id, status, location || existing.destination, note || statusLabels[status]).run()

  return c.json({ id, status, success: true })
})

// DELETE shipment
shipments.delete('/:id', async (c) => {
  const id = c.req.param('id')
  const { DB } = c.env
  const existing = await DB.prepare('SELECT id FROM shipments WHERE id = ?').bind(id).first()
  if (!existing) return c.json({ error: 'Shipment not found' }, 404)
  await DB.prepare('DELETE FROM shipment_events WHERE shipment_id = ?').bind(id).run()
  await DB.prepare('DELETE FROM shipments WHERE id = ?').bind(id).run()
  return c.json({ success: true })
})

// GET dashboard stats
shipments.get('/stats/summary', async (c) => {
  const { DB } = c.env

  const [total, byStatus, recent] = await Promise.all([
    DB.prepare('SELECT COUNT(*) as total FROM shipments').first(),
    DB.prepare(`
      SELECT status, COUNT(*) as count FROM shipments GROUP BY status
    `).all(),
    DB.prepare(`
      SELECT s.*, c.name as customer_name
      FROM shipments s LEFT JOIN customers c ON c.id = s.customer_id
      ORDER BY s.updated_at DESC LIMIT 5
    `).all()
  ])

  return c.json({
    total: (total as any)?.total ?? 0,
    byStatus: byStatus.results,
    recent: recent.results
  })
})

export default shipments
