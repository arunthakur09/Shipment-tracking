import { Hono } from 'hono'
import { cors } from 'hono/cors'

type Bindings = { DB: D1Database }
const customers = new Hono<{ Bindings: Bindings }>()

customers.use('*', cors())

// GET all customers
customers.get('/', async (c) => {
  const { DB } = c.env
  const { results } = await DB.prepare(`
    SELECT c.*, COUNT(s.id) as shipment_count
    FROM customers c
    LEFT JOIN shipments s ON s.customer_id = c.id
    GROUP BY c.id
    ORDER BY c.created_at DESC
  `).all()
  return c.json(results)
})

// GET single customer
customers.get('/:id', async (c) => {
  const id = c.req.param('id')
  const { DB } = c.env
  const customer = await DB.prepare('SELECT * FROM customers WHERE id = ?').bind(id).first()
  if (!customer) return c.json({ error: 'Customer not found' }, 404)
  return c.json(customer)
})

// CREATE customer
customers.post('/', async (c) => {
  const { DB } = c.env
  const body = await c.req.json()
  const { name, email, phone, company, address } = body

  if (!name || !email) {
    return c.json({ error: 'Name and email are required' }, 400)
  }

  const result = await DB.prepare(
    'INSERT INTO customers (name, email, phone, company, address) VALUES (?, ?, ?, ?, ?)'
  ).bind(name, email, phone || null, company || null, address || null).run()

  return c.json({ id: result.meta.last_row_id, name, email, phone, company, address }, 201)
})

// UPDATE customer
customers.put('/:id', async (c) => {
  const id = c.req.param('id')
  const { DB } = c.env
  const body = await c.req.json()
  const { name, email, phone, company, address } = body

  const existing = await DB.prepare('SELECT id FROM customers WHERE id = ?').bind(id).first()
  if (!existing) return c.json({ error: 'Customer not found' }, 404)

  await DB.prepare(
    'UPDATE customers SET name=?, email=?, phone=?, company=?, address=? WHERE id=?'
  ).bind(name, email, phone || null, company || null, address || null, id).run()

  return c.json({ id, name, email, phone, company, address })
})

// DELETE customer
customers.delete('/:id', async (c) => {
  const id = c.req.param('id')
  const { DB } = c.env
  const existing = await DB.prepare('SELECT id FROM customers WHERE id = ?').bind(id).first()
  if (!existing) return c.json({ error: 'Customer not found' }, 404)
  await DB.prepare('DELETE FROM customers WHERE id = ?').bind(id).run()
  return c.json({ success: true })
})

export default customers
