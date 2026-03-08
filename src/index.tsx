import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'
import customersRoute from './routes/customers'
import shipmentsRoute from './routes/shipments'

type Bindings = { DB: D1Database }

const app = new Hono<{ Bindings: Bindings }>()

app.use('*', cors())
app.use('/static/*', serveStatic({ root: './' }))

// Mount API routes
app.route('/api/customers', customersRoute)
app.route('/api/shipments', shipmentsRoute)

// Serve the SPA
app.get('*', (c) => {
  return c.html(html)
})

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ShipTrack CRM</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css"/>
  <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <style>
    body { font-family: 'Inter', system-ui, sans-serif; background: #f1f5f9; }

    /* Sidebar */
    .sidebar { width: 250px; min-height: 100vh; background: linear-gradient(180deg, #1e293b 0%, #0f172a 100%); transition: all 0.3s; }
    .sidebar-link { display:flex; align-items:center; gap:12px; padding:10px 20px; color:#94a3b8; border-radius:8px; margin:2px 8px; transition:all 0.2s; cursor:pointer; font-size:14px; }
    .sidebar-link:hover, .sidebar-link.active { background:#3b82f6; color:white; }
    .sidebar-link i { width:18px; text-align:center; }

    /* Status badges */
    .badge { display:inline-flex; align-items:center; gap:4px; padding:3px 10px; border-radius:999px; font-size:12px; font-weight:600; }
    .badge-pending    { background:#fef9c3; color:#854d0e; }
    .badge-processing { background:#dbeafe; color:#1e40af; }
    .badge-in_transit { background:#e0e7ff; color:#3730a3; }
    .badge-out_for_delivery { background:#fce7f3; color:#9d174d; }
    .badge-delivered  { background:#dcfce7; color:#166534; }
    .badge-failed     { background:#fee2e2; color:#991b1b; }
    .badge-returned   { background:#f3f4f6; color:#374151; }

    /* Cards */
    .stat-card { background:white; border-radius:12px; padding:20px; box-shadow:0 1px 3px rgba(0,0,0,0.08); }
    .data-table { width:100%; border-collapse:separate; border-spacing:0; }
    .data-table thead th { background:#f8fafc; padding:10px 14px; text-align:left; font-size:12px; font-weight:600; color:#64748b; text-transform:uppercase; letter-spacing:0.05em; border-bottom:1px solid #e2e8f0; }
    .data-table tbody tr { transition:background 0.15s; cursor:pointer; }
    .data-table tbody tr:hover { background:#f8fafc; }
    .data-table tbody td { padding:12px 14px; font-size:14px; color:#374151; border-bottom:1px solid #f1f5f9; }

    /* Modal */
    .modal-overlay { display:none; position:fixed; inset:0; background:rgba(0,0,0,0.5); z-index:50; align-items:center; justify-content:center; padding:16px; }
    .modal-overlay.open { display:flex; }
    .modal { background:white; border-radius:16px; width:100%; max-width:600px; max-height:90vh; overflow-y:auto; box-shadow:0 25px 50px rgba(0,0,0,0.25); }

    /* Timeline */
    .timeline-item { display:flex; gap:16px; padding:12px 0; position:relative; }
    .timeline-item:not(:last-child)::after { content:''; position:absolute; left:15px; top:36px; bottom:0; width:2px; background:#e2e8f0; }
    .timeline-dot { width:32px; height:32px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:12px; flex-shrink:0; z-index:1; }

    /* Tabs */
    .tab-btn { padding:8px 16px; border-radius:8px; font-size:14px; font-weight:500; cursor:pointer; transition:all 0.2s; color:#64748b; }
    .tab-btn.active { background:#3b82f6; color:white; }
    .tab-btn:hover:not(.active) { background:#f1f5f9; }

    /* Forms */
    .form-input { width:100%; border:1px solid #e2e8f0; border-radius:8px; padding:8px 12px; font-size:14px; outline:none; transition:border-color 0.2s; }
    .form-input:focus { border-color:#3b82f6; box-shadow:0 0 0 3px rgba(59,130,246,0.1); }
    .form-label { display:block; font-size:13px; font-weight:500; color:#374151; margin-bottom:4px; }
    .btn { padding:8px 16px; border-radius:8px; font-size:14px; font-weight:500; cursor:pointer; transition:all 0.2s; border:none; }
    .btn-primary { background:#3b82f6; color:white; }
    .btn-primary:hover { background:#2563eb; }
    .btn-secondary { background:#f1f5f9; color:#374151; }
    .btn-secondary:hover { background:#e2e8f0; }
    .btn-danger { background:#fee2e2; color:#991b1b; }
    .btn-danger:hover { background:#fecaca; }
    .btn-success { background:#dcfce7; color:#166534; }
    .btn-success:hover { background:#bbf7d0; }

    /* Scrollbar */
    ::-webkit-scrollbar { width:6px; }
    ::-webkit-scrollbar-track { background:#f1f5f9; }
    ::-webkit-scrollbar-thumb { background:#cbd5e1; border-radius:3px; }

    .search-box { background:white; border:1px solid #e2e8f0; border-radius:8px; padding:8px 12px 8px 36px; font-size:14px; outline:none; transition:all 0.2s; }
    .search-box:focus { border-color:#3b82f6; box-shadow:0 0 0 3px rgba(59,130,246,0.1); }

    @media (max-width: 768px) {
      .sidebar { width: 64px; }
      .sidebar-label { display: none; }
      .main-content { margin-left: 0; }
    }
  </style>
</head>
<body>
<div id="app" class="flex min-h-screen">
  <!-- Sidebar -->
  <aside class="sidebar flex-shrink-0">
    <div class="p-4 border-b border-slate-700 flex items-center gap-3">
      <div class="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
        <i class="fas fa-shipping-fast text-white text-sm"></i>
      </div>
      <div class="sidebar-label">
        <div class="text-white font-bold text-sm">ShipTrack CRM</div>
        <div class="text-slate-400 text-xs">Logistics Management</div>
      </div>
    </div>
    <nav class="p-3 space-y-1 mt-2">
      <div class="sidebar-link active" onclick="navigate('dashboard')">
        <i class="fas fa-tachometer-alt"></i>
        <span class="sidebar-label">Dashboard</span>
      </div>
      <div class="sidebar-link" onclick="navigate('shipments')">
        <i class="fas fa-box"></i>
        <span class="sidebar-label">Shipments</span>
      </div>
      <div class="sidebar-link" onclick="navigate('customers')">
        <i class="fas fa-users"></i>
        <span class="sidebar-label">Customers</span>
      </div>
      <div class="sidebar-link" onclick="navigate('track')">
        <i class="fas fa-search-location"></i>
        <span class="sidebar-label">Track Package</span>
      </div>
    </nav>
  </aside>

  <!-- Main Content -->
  <main class="flex-1 overflow-hidden flex flex-col">
    <!-- Topbar -->
    <header class="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between flex-shrink-0">
      <div>
        <h1 id="page-title" class="text-xl font-bold text-slate-800">Dashboard</h1>
        <p id="page-subtitle" class="text-sm text-slate-500">Overview of your logistics operations</p>
      </div>
      <div class="flex items-center gap-3">
        <div class="relative">
          <i class="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm"></i>
          <input type="text" id="global-search" class="search-box w-64" placeholder="Search shipments..." oninput="onSearch(this.value)"/>
        </div>
        <button id="add-btn" class="btn btn-primary flex items-center gap-2" onclick="onAddClick()">
          <i class="fas fa-plus"></i>
          <span>New Shipment</span>
        </button>
      </div>
    </header>

    <!-- Page Content -->
    <div class="flex-1 overflow-y-auto p-6">
      <!-- Dashboard -->
      <div id="page-dashboard">
        <div id="stats-grid" class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6"></div>
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div class="lg:col-span-2 stat-card">
            <h3 class="font-semibold text-slate-700 mb-4">Shipments by Status</h3>
            <canvas id="statusChart" height="200"></canvas>
          </div>
          <div class="stat-card">
            <h3 class="font-semibold text-slate-700 mb-4">Recent Activity</h3>
            <div id="recent-list" class="space-y-3"></div>
          </div>
        </div>
      </div>

      <!-- Shipments -->
      <div id="page-shipments" class="hidden">
        <div class="stat-card">
          <div class="flex items-center gap-3 mb-4 flex-wrap">
            <div id="status-filters" class="flex gap-2 flex-wrap flex-1"></div>
          </div>
          <div class="overflow-x-auto">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Tracking #</th>
                  <th>Customer</th>
                  <th>Origin → Destination</th>
                  <th>Carrier</th>
                  <th>Status</th>
                  <th>Est. Delivery</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="shipments-tbody"></tbody>
            </table>
          </div>
          <div id="shipments-empty" class="hidden text-center py-16 text-slate-400">
            <i class="fas fa-box-open text-5xl mb-3 opacity-30"></i>
            <p class="text-lg font-medium">No shipments found</p>
            <p class="text-sm">Create your first shipment to get started</p>
          </div>
        </div>
      </div>

      <!-- Customers -->
      <div id="page-customers" class="hidden">
        <div class="stat-card">
          <div class="overflow-x-auto">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Company</th>
                  <th>Shipments</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="customers-tbody"></tbody>
            </table>
          </div>
          <div id="customers-empty" class="hidden text-center py-16 text-slate-400">
            <i class="fas fa-users text-5xl mb-3 opacity-30"></i>
            <p class="text-lg font-medium">No customers found</p>
          </div>
        </div>
      </div>

      <!-- Track -->
      <div id="page-track" class="hidden">
        <div class="max-w-2xl mx-auto">
          <div class="stat-card mb-6">
            <h3 class="font-semibold text-slate-700 mb-3">Track a Package</h3>
            <div class="flex gap-3">
              <input id="track-input" type="text" class="form-input" placeholder="Enter tracking number (e.g. TRK-123456)"/>
              <button class="btn btn-primary whitespace-nowrap" onclick="trackShipment()">
                <i class="fas fa-search mr-2"></i>Track
              </button>
            </div>
          </div>
          <div id="track-result" class="hidden"></div>
          <div id="track-not-found" class="hidden stat-card text-center py-12 text-slate-400">
            <i class="fas fa-search text-4xl mb-3 opacity-30"></i>
            <p class="font-medium">No shipment found</p>
            <p class="text-sm">Check the tracking number and try again</p>
          </div>
        </div>
      </div>
    </div>
  </main>
</div>

<!-- Shipment Modal -->
<div id="shipment-modal" class="modal-overlay" onclick="closeModalOnOverlay(event,'shipment-modal')">
  <div class="modal">
    <div class="flex items-center justify-between p-5 border-b">
      <h2 id="shipment-modal-title" class="text-lg font-semibold text-slate-800">New Shipment</h2>
      <button onclick="closeModal('shipment-modal')" class="text-slate-400 hover:text-slate-600 text-xl"><i class="fas fa-times"></i></button>
    </div>
    <form id="shipment-form" class="p-5 space-y-4" onsubmit="submitShipment(event)">
      <input type="hidden" id="shipment-id"/>
      <div class="grid grid-cols-2 gap-4">
        <div class="col-span-2">
          <label class="form-label">Customer *</label>
          <select id="s-customer" class="form-input" required></select>
        </div>
        <div>
          <label class="form-label">Origin *</label>
          <input id="s-origin" class="form-input" placeholder="City, State" required/>
        </div>
        <div>
          <label class="form-label">Destination *</label>
          <input id="s-destination" class="form-input" placeholder="City, State" required/>
        </div>
        <div>
          <label class="form-label">Carrier *</label>
          <select id="s-carrier" class="form-input" required>
            <option value="">Select carrier</option>
            <option>FedEx</option><option>UPS</option><option>DHL</option>
            <option>USPS</option><option>Amazon Logistics</option><option>Other</option>
          </select>
        </div>
        <div>
          <label class="form-label">Service Type</label>
          <select id="s-service" class="form-input">
            <option value="standard">Standard</option>
            <option value="express">Express</option>
            <option value="overnight">Overnight</option>
            <option value="economy">Economy</option>
          </select>
        </div>
        <div>
          <label class="form-label">Weight (kg)</label>
          <input id="s-weight" type="number" step="0.1" class="form-input" placeholder="0.0"/>
        </div>
        <div>
          <label class="form-label">Est. Delivery Date</label>
          <input id="s-delivery" type="date" class="form-input"/>
        </div>
        <div class="col-span-2">
          <label class="form-label">Package Description</label>
          <input id="s-description" class="form-input" placeholder="Brief description of contents"/>
        </div>
        <div class="col-span-2">
          <label class="form-label">Notes</label>
          <textarea id="s-notes" class="form-input" rows="2" placeholder="Internal notes..."></textarea>
        </div>
      </div>
      <div class="flex justify-end gap-3 pt-2">
        <button type="button" class="btn btn-secondary" onclick="closeModal('shipment-modal')">Cancel</button>
        <button type="submit" class="btn btn-primary"><i class="fas fa-save mr-2"></i>Save Shipment</button>
      </div>
    </form>
  </div>
</div>

<!-- Customer Modal -->
<div id="customer-modal" class="modal-overlay" onclick="closeModalOnOverlay(event,'customer-modal')">
  <div class="modal">
    <div class="flex items-center justify-between p-5 border-b">
      <h2 id="customer-modal-title" class="text-lg font-semibold text-slate-800">New Customer</h2>
      <button onclick="closeModal('customer-modal')" class="text-slate-400 hover:text-slate-600 text-xl"><i class="fas fa-times"></i></button>
    </div>
    <form id="customer-form" class="p-5 space-y-4" onsubmit="submitCustomer(event)">
      <input type="hidden" id="customer-id"/>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="form-label">Name *</label>
          <input id="c-name" class="form-input" required/>
        </div>
        <div>
          <label class="form-label">Email *</label>
          <input id="c-email" type="email" class="form-input" required/>
        </div>
        <div>
          <label class="form-label">Phone</label>
          <input id="c-phone" class="form-input" placeholder="+1-555-0000"/>
        </div>
        <div>
          <label class="form-label">Company</label>
          <input id="c-company" class="form-input" placeholder="Company name"/>
        </div>
        <div class="col-span-2">
          <label class="form-label">Address</label>
          <input id="c-address" class="form-input" placeholder="Full address"/>
        </div>
      </div>
      <div class="flex justify-end gap-3 pt-2">
        <button type="button" class="btn btn-secondary" onclick="closeModal('customer-modal')">Cancel</button>
        <button type="submit" class="btn btn-primary"><i class="fas fa-save mr-2"></i>Save Customer</button>
      </div>
    </form>
  </div>
</div>

<!-- Status Update Modal -->
<div id="status-modal" class="modal-overlay" onclick="closeModalOnOverlay(event,'status-modal')">
  <div class="modal" style="max-width:420px">
    <div class="flex items-center justify-between p-5 border-b">
      <h2 class="text-lg font-semibold text-slate-800">Update Status</h2>
      <button onclick="closeModal('status-modal')" class="text-slate-400 hover:text-slate-600 text-xl"><i class="fas fa-times"></i></button>
    </div>
    <div class="p-5 space-y-4">
      <input type="hidden" id="status-shipment-id"/>
      <div>
        <label class="form-label">New Status</label>
        <select id="status-select" class="form-input">
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="in_transit">In Transit</option>
          <option value="out_for_delivery">Out for Delivery</option>
          <option value="delivered">Delivered</option>
          <option value="failed">Failed</option>
          <option value="returned">Returned</option>
        </select>
      </div>
      <div>
        <label class="form-label">Current Location</label>
        <input id="status-location" class="form-input" placeholder="City, State"/>
      </div>
      <div>
        <label class="form-label">Note</label>
        <input id="status-note" class="form-input" placeholder="Optional note..."/>
      </div>
      <div class="flex justify-end gap-3">
        <button class="btn btn-secondary" onclick="closeModal('status-modal')">Cancel</button>
        <button class="btn btn-primary" onclick="submitStatusUpdate()"><i class="fas fa-check mr-2"></i>Update</button>
      </div>
    </div>
  </div>
</div>

<!-- Shipment Detail Modal -->
<div id="detail-modal" class="modal-overlay" onclick="closeModalOnOverlay(event,'detail-modal')">
  <div class="modal" style="max-width:700px">
    <div class="flex items-center justify-between p-5 border-b">
      <h2 class="text-lg font-semibold text-slate-800">Shipment Details</h2>
      <button onclick="closeModal('detail-modal')" class="text-slate-400 hover:text-slate-600 text-xl"><i class="fas fa-times"></i></button>
    </div>
    <div id="detail-content" class="p-5"></div>
  </div>
</div>

<!-- Toast -->
<div id="toast" class="fixed bottom-6 right-6 z-[100] space-y-2"></div>

<script>
// ─── State ───────────────────────────────────────────
let currentPage = 'dashboard';
let allShipments = [];
let allCustomers = [];
let activeStatusFilter = 'all';
let searchQuery = '';
let statusChartInstance = null;

// ─── Navigation ──────────────────────────────────────
function navigate(page) {
  currentPage = page;
  document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
  document.querySelector(\`.sidebar-link[onclick="navigate('\${page}')"]\`).classList.add('active');

  ['dashboard','shipments','customers','track'].forEach(p => {
    document.getElementById('page-'+p).classList.toggle('hidden', p !== page);
  });

  const titles = {
    dashboard: ['Dashboard', 'Overview of your logistics operations'],
    shipments: ['Shipments', 'Manage all your shipments'],
    customers: ['Customers', 'Manage your customer base'],
    track: ['Track Package', 'Real-time shipment tracking']
  };
  document.getElementById('page-title').textContent = titles[page][0];
  document.getElementById('page-subtitle').textContent = titles[page][1];

  const addBtn = document.getElementById('add-btn');
  if (page === 'customers') {
    addBtn.innerHTML = '<i class="fas fa-plus"></i><span>New Customer</span>';
  } else {
    addBtn.innerHTML = '<i class="fas fa-plus"></i><span>New Shipment</span>';
  }
  addBtn.style.display = page === 'track' ? 'none' : '';

  document.getElementById('global-search').value = '';
  searchQuery = '';

  if (page === 'dashboard') loadDashboard();
  else if (page === 'shipments') loadShipments();
  else if (page === 'customers') loadCustomers();
}

function onAddClick() {
  if (currentPage === 'customers') openCustomerModal();
  else openShipmentModal();
}

// ─── Toast ───────────────────────────────────────────
function toast(msg, type='success') {
  const colors = { success:'bg-green-500', error:'bg-red-500', info:'bg-blue-500' };
  const t = document.createElement('div');
  t.className = \`\${colors[type]} text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 text-sm font-medium transition-all\`;
  t.innerHTML = \`<i class="fas fa-\${type==='success'?'check-circle':type==='error'?'exclamation-circle':'info-circle'}"></i>\${msg}\`;
  document.getElementById('toast').appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

// ─── Modal helpers ────────────────────────────────────
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
function closeModalOnOverlay(e, id) { if (e.target.id === id) closeModal(id); }

// ─── Status helpers ───────────────────────────────────
const STATUS_CONFIG = {
  pending:          { label:'Pending',          icon:'fa-clock',           color:'badge-pending' },
  processing:       { label:'Processing',       icon:'fa-cog',             color:'badge-processing' },
  in_transit:       { label:'In Transit',       icon:'fa-truck',           color:'badge-in_transit' },
  out_for_delivery: { label:'Out for Delivery', icon:'fa-shipping-fast',   color:'badge-out_for_delivery' },
  delivered:        { label:'Delivered',        icon:'fa-check-circle',    color:'badge-delivered' },
  failed:           { label:'Failed',           icon:'fa-times-circle',    color:'badge-failed' },
  returned:         { label:'Returned',         icon:'fa-undo',            color:'badge-returned' }
};

function statusBadge(status) {
  const cfg = STATUS_CONFIG[status] || { label: status, icon:'fa-circle', color:'' };
  return \`<span class="badge \${cfg.color}"><i class="fas \${cfg.icon}"></i>\${cfg.label}</span>\`;
}

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
}

// ─── Dashboard ────────────────────────────────────────
async function loadDashboard() {
  try {
    const [statsRes, _] = await Promise.all([
      axios.get('/api/shipments/stats/summary'),
      loadCustomersData()
    ]);
    const stats = statsRes.data;

    const statusCounts = {};
    (stats.byStatus || []).forEach(r => { statusCounts[r.status] = r.count; });

    const statCards = [
      { label:'Total Shipments', value: stats.total, icon:'fa-box', color:'bg-blue-50 text-blue-600', change:'All time' },
      { label:'In Transit',      value: statusCounts.in_transit||0, icon:'fa-truck', color:'bg-purple-50 text-purple-600', change:'Active shipments' },
      { label:'Delivered',       value: statusCounts.delivered||0, icon:'fa-check-circle', color:'bg-green-50 text-green-600', change:'Successfully delivered' },
      { label:'Pending',         value: (statusCounts.pending||0)+(statusCounts.processing||0), icon:'fa-clock', color:'bg-yellow-50 text-yellow-600', change:'Awaiting pickup' }
    ];

    document.getElementById('stats-grid').innerHTML = statCards.map(s => \`
      <div class="stat-card flex items-center gap-4">
        <div class="w-12 h-12 rounded-xl \${s.color} flex items-center justify-center flex-shrink-0">
          <i class="fas \${s.icon} text-xl"></i>
        </div>
        <div>
          <div class="text-2xl font-bold text-slate-800">\${s.value}</div>
          <div class="text-sm font-medium text-slate-600">\${s.label}</div>
          <div class="text-xs text-slate-400">\${s.change}</div>
        </div>
      </div>
    \`).join('');

    // Chart
    const labels = Object.keys(STATUS_CONFIG);
    const data = labels.map(s => statusCounts[s] || 0);
    const colors = ['#f59e0b','#3b82f6','#8b5cf6','#ec4899','#10b981','#ef4444','#6b7280'];

    if (statusChartInstance) statusChartInstance.destroy();
    statusChartInstance = new Chart(document.getElementById('statusChart'), {
      type: 'bar',
      data: {
        labels: labels.map(s => STATUS_CONFIG[s].label),
        datasets: [{ data, backgroundColor: colors, borderRadius: 6, borderSkipped: false }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
      }
    });

    // Recent
    document.getElementById('recent-list').innerHTML = (stats.recent || []).map(s => \`
      <div class="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 cursor-pointer" onclick="showDetail(\${s.id})">
        <div class="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
          <i class="fas fa-box text-blue-500 text-xs"></i>
        </div>
        <div class="flex-1 min-w-0">
          <div class="text-sm font-medium text-slate-700 truncate">\${s.tracking_number}</div>
          <div class="text-xs text-slate-400 truncate">\${s.customer_name || 'Unknown'}</div>
        </div>
        \${statusBadge(s.status)}
      </div>
    \`).join('');
  } catch(e) {
    toast('Failed to load dashboard data', 'error');
  }
}

// ─── Shipments ────────────────────────────────────────
async function loadShipments() {
  try {
    const res = await axios.get('/api/shipments', {
      params: { status: activeStatusFilter === 'all' ? undefined : activeStatusFilter, search: searchQuery || undefined }
    });
    allShipments = res.data;
    renderShipmentFilters();
    renderShipmentsTable();
  } catch(e) {
    toast('Failed to load shipments', 'error');
  }
}

function renderShipmentFilters() {
  const filters = ['all', 'pending', 'processing', 'in_transit', 'out_for_delivery', 'delivered', 'failed'];
  const labels = { all:'All', pending:'Pending', processing:'Processing', in_transit:'In Transit',
    out_for_delivery:'Out for Delivery', delivered:'Delivered', failed:'Failed' };
  document.getElementById('status-filters').innerHTML = filters.map(f =>
    \`<button class="tab-btn \${activeStatusFilter===f?'active':''}" onclick="setStatusFilter('\${f}')">\${labels[f]}</button>\`
  ).join('');
}

function setStatusFilter(f) {
  activeStatusFilter = f;
  loadShipments();
}

function renderShipmentsTable() {
  const tbody = document.getElementById('shipments-tbody');
  const empty = document.getElementById('shipments-empty');
  if (!allShipments.length) {
    tbody.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  tbody.innerHTML = allShipments.map(s => \`
    <tr onclick="showDetail(\${s.id})">
      <td><span class="font-mono text-xs bg-slate-100 px-2 py-1 rounded">\${s.tracking_number}</span></td>
      <td>
        <div class="font-medium text-slate-700">\${s.customer_name||'—'}</div>
        <div class="text-xs text-slate-400">\${s.customer_company||s.customer_email||''}</div>
      </td>
      <td>
        <div class="flex items-center gap-2 text-sm">
          <span class="text-slate-500 truncate max-w-24">\${s.origin}</span>
          <i class="fas fa-arrow-right text-slate-300 text-xs flex-shrink-0"></i>
          <span class="text-slate-500 truncate max-w-24">\${s.destination}</span>
        </div>
      </td>
      <td><span class="text-sm text-slate-600">\${s.carrier}</span></td>
      <td>\${statusBadge(s.status)}</td>
      <td class="text-sm text-slate-500">\${fmtDate(s.estimated_delivery)}</td>
      <td onclick="event.stopPropagation()">
        <div class="flex gap-1">
          <button class="btn btn-secondary text-xs px-2 py-1" title="Update Status" onclick="openStatusModal(\${s.id},'\${s.status}')"><i class="fas fa-edit"></i></button>
          <button class="btn btn-secondary text-xs px-2 py-1" title="Edit" onclick="editShipment(\${s.id})"><i class="fas fa-pen"></i></button>
          <button class="btn btn-danger text-xs px-2 py-1" title="Delete" onclick="deleteShipment(\${s.id})"><i class="fas fa-trash"></i></button>
        </div>
      </td>
    </tr>
  \`).join('');
}

// ─── Customers ────────────────────────────────────────
async function loadCustomers() {
  try {
    await loadCustomersData();
    renderCustomersTable();
  } catch(e) {
    toast('Failed to load customers', 'error');
  }
}

async function loadCustomersData() {
  const res = await axios.get('/api/customers');
  allCustomers = res.data;
}

function renderCustomersTable() {
  const tbody = document.getElementById('customers-tbody');
  const empty = document.getElementById('customers-empty');
  const list = searchQuery ? allCustomers.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.company||'').toLowerCase().includes(searchQuery.toLowerCase())
  ) : allCustomers;

  if (!list.length) {
    tbody.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  tbody.innerHTML = list.map(c => \`
    <tr>
      <td>
        <div class="flex items-center gap-3">
          <div class="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            \${c.name.charAt(0).toUpperCase()}
          </div>
          <span class="font-medium text-slate-700">\${c.name}</span>
        </div>
      </td>
      <td class="text-sm text-slate-600">\${c.email}</td>
      <td class="text-sm text-slate-500">\${c.phone||'—'}</td>
      <td class="text-sm text-slate-500">\${c.company||'—'}</td>
      <td>
        <span class="text-sm font-semibold text-blue-600 bg-blue-50 px-2 py-1 rounded">\${c.shipment_count||0}</span>
      </td>
      <td onclick="event.stopPropagation()">
        <div class="flex gap-1">
          <button class="btn btn-secondary text-xs px-2 py-1" onclick="editCustomer(\${c.id})"><i class="fas fa-pen"></i></button>
          <button class="btn btn-danger text-xs px-2 py-1" onclick="deleteCustomer(\${c.id})"><i class="fas fa-trash"></i></button>
        </div>
      </td>
    </tr>
  \`).join('');
}

// ─── Search ───────────────────────────────────────────
function onSearch(val) {
  searchQuery = val;
  if (currentPage === 'shipments') loadShipments();
  else if (currentPage === 'customers') renderCustomersTable();
}

// ─── Shipment CRUD ────────────────────────────────────
async function openShipmentModal(shipment=null) {
  await loadCustomersData();
  const sel = document.getElementById('s-customer');
  sel.innerHTML = allCustomers.map(c => \`<option value="\${c.id}">\${c.name} (\${c.company||c.email})</option>\`).join('');

  document.getElementById('shipment-modal-title').textContent = shipment ? 'Edit Shipment' : 'New Shipment';
  document.getElementById('shipment-id').value = shipment?.id || '';
  document.getElementById('s-customer').value = shipment?.customer_id || (allCustomers[0]?.id || '');
  document.getElementById('s-origin').value = shipment?.origin || '';
  document.getElementById('s-destination').value = shipment?.destination || '';
  document.getElementById('s-carrier').value = shipment?.carrier || '';
  document.getElementById('s-service').value = shipment?.service_type || 'standard';
  document.getElementById('s-weight').value = shipment?.weight || '';
  document.getElementById('s-delivery').value = shipment?.estimated_delivery ? shipment.estimated_delivery.split('T')[0] : '';
  document.getElementById('s-description').value = shipment?.description || '';
  document.getElementById('s-notes').value = shipment?.notes || '';
  openModal('shipment-modal');
}

async function editShipment(id) {
  try {
    const res = await axios.get(\`/api/shipments/\${id}\`);
    openShipmentModal(res.data);
  } catch(e) { toast('Failed to load shipment', 'error'); }
}

async function submitShipment(e) {
  e.preventDefault();
  const id = document.getElementById('shipment-id').value;
  const data = {
    customer_id: document.getElementById('s-customer').value,
    origin: document.getElementById('s-origin').value,
    destination: document.getElementById('s-destination').value,
    carrier: document.getElementById('s-carrier').value,
    service_type: document.getElementById('s-service').value,
    weight: document.getElementById('s-weight').value || null,
    estimated_delivery: document.getElementById('s-delivery').value || null,
    description: document.getElementById('s-description').value,
    notes: document.getElementById('s-notes').value
  };

  try {
    if (id) {
      await axios.put(\`/api/shipments/\${id}\`, data);
      toast('Shipment updated successfully');
    } else {
      await axios.post('/api/shipments', data);
      toast('Shipment created successfully');
    }
    closeModal('shipment-modal');
    loadShipments();
    if (currentPage === 'dashboard') loadDashboard();
  } catch(e) {
    toast(e.response?.data?.error || 'Failed to save shipment', 'error');
  }
}

async function deleteShipment(id) {
  if (!confirm('Delete this shipment? This cannot be undone.')) return;
  try {
    await axios.delete(\`/api/shipments/\${id}\`);
    toast('Shipment deleted');
    loadShipments();
  } catch(e) { toast('Failed to delete shipment', 'error'); }
}

// ─── Status Update ────────────────────────────────────
function openStatusModal(id, currentStatus) {
  document.getElementById('status-shipment-id').value = id;
  document.getElementById('status-select').value = currentStatus;
  document.getElementById('status-location').value = '';
  document.getElementById('status-note').value = '';
  openModal('status-modal');
}

async function submitStatusUpdate() {
  const id = document.getElementById('status-shipment-id').value;
  const status = document.getElementById('status-select').value;
  const location = document.getElementById('status-location').value;
  const note = document.getElementById('status-note').value;
  try {
    await axios.patch(\`/api/shipments/\${id}/status\`, { status, location, note });
    toast(\`Status updated to \${STATUS_CONFIG[status]?.label || status}\`);
    closeModal('status-modal');
    loadShipments();
    if (currentPage === 'dashboard') loadDashboard();
  } catch(e) {
    toast(e.response?.data?.error || 'Failed to update status', 'error');
  }
}

// ─── Customer CRUD ────────────────────────────────────
function openCustomerModal(customer=null) {
  document.getElementById('customer-modal-title').textContent = customer ? 'Edit Customer' : 'New Customer';
  document.getElementById('customer-id').value = customer?.id || '';
  document.getElementById('c-name').value = customer?.name || '';
  document.getElementById('c-email').value = customer?.email || '';
  document.getElementById('c-phone').value = customer?.phone || '';
  document.getElementById('c-company').value = customer?.company || '';
  document.getElementById('c-address').value = customer?.address || '';
  openModal('customer-modal');
}

async function editCustomer(id) {
  try {
    const res = await axios.get(\`/api/customers/\${id}\`);
    openCustomerModal(res.data);
  } catch(e) { toast('Failed to load customer', 'error'); }
}

async function submitCustomer(e) {
  e.preventDefault();
  const id = document.getElementById('customer-id').value;
  const data = {
    name: document.getElementById('c-name').value,
    email: document.getElementById('c-email').value,
    phone: document.getElementById('c-phone').value,
    company: document.getElementById('c-company').value,
    address: document.getElementById('c-address').value
  };
  try {
    if (id) {
      await axios.put(\`/api/customers/\${id}\`, data);
      toast('Customer updated');
    } else {
      await axios.post('/api/customers', data);
      toast('Customer created');
    }
    closeModal('customer-modal');
    loadCustomers();
  } catch(e) {
    toast(e.response?.data?.error || 'Failed to save customer', 'error');
  }
}

async function deleteCustomer(id) {
  if (!confirm('Delete this customer?')) return;
  try {
    await axios.delete(\`/api/customers/\${id}\`);
    toast('Customer deleted');
    loadCustomers();
  } catch(e) { toast('Failed to delete customer', 'error'); }
}

// ─── Detail View ──────────────────────────────────────
async function showDetail(id) {
  try {
    const res = await axios.get(\`/api/shipments/\${id}\`);
    const s = res.data;
    const events = s.events || [];

    const timelineHTML = events.map((ev, i) => {
      const cfg = STATUS_CONFIG[ev.status] || { icon:'fa-circle', color:'badge-pending' };
      const dotColors = {
        'badge-pending':'bg-yellow-100 text-yellow-600',
        'badge-processing':'bg-blue-100 text-blue-600',
        'badge-in_transit':'bg-purple-100 text-purple-600',
        'badge-out_for_delivery':'bg-pink-100 text-pink-600',
        'badge-delivered':'bg-green-100 text-green-600',
        'badge-failed':'bg-red-100 text-red-600',
        'badge-returned':'bg-gray-100 text-gray-600'
      };
      const isLast = i === events.length - 1;
      return \`
        <div class="timeline-item">
          <div class="timeline-dot \${dotColors[cfg.color]||'bg-slate-100 text-slate-500'} \${isLast?'ring-2 ring-offset-2 ring-blue-400':''}">
            <i class="fas \${cfg.icon}"></i>
          </div>
          <div class="flex-1 pb-2">
            <div class="flex items-center justify-between">
              <span class="font-medium text-sm text-slate-700">\${ev.description}</span>
              <span class="text-xs text-slate-400 ml-2 whitespace-nowrap">\${fmtDate(ev.timestamp)}</span>
            </div>
            \${ev.location ? \`<div class="text-xs text-slate-500 mt-0.5"><i class="fas fa-map-marker-alt mr-1"></i>\${ev.location}</div>\` : ''}
          </div>
        </div>
      \`;
    }).join('');

    document.getElementById('detail-content').innerHTML = \`
      <div class="grid grid-cols-2 gap-6 mb-6">
        <div>
          <div class="flex items-center gap-3 mb-4">
            \${statusBadge(s.status)}
            <span class="font-mono text-sm bg-slate-100 px-2 py-1 rounded">\${s.tracking_number}</span>
          </div>
          <div class="space-y-2 text-sm">
            <div class="flex gap-2"><span class="text-slate-400 w-28">Customer:</span><span class="font-medium">\${s.customer_name||'—'}</span></div>
            <div class="flex gap-2"><span class="text-slate-400 w-28">Company:</span><span>\${s.customer_company||'—'}</span></div>
            <div class="flex gap-2"><span class="text-slate-400 w-28">Email:</span><span>\${s.customer_email||'—'}</span></div>
            <div class="flex gap-2"><span class="text-slate-400 w-28">Phone:</span><span>\${s.customer_phone||'—'}</span></div>
          </div>
        </div>
        <div class="space-y-2 text-sm">
          <div class="flex gap-2"><span class="text-slate-400 w-28">From:</span><span class="font-medium">\${s.origin}</span></div>
          <div class="flex gap-2"><span class="text-slate-400 w-28">To:</span><span class="font-medium">\${s.destination}</span></div>
          <div class="flex gap-2"><span class="text-slate-400 w-28">Carrier:</span><span>\${s.carrier}</span></div>
          <div class="flex gap-2"><span class="text-slate-400 w-28">Service:</span><span class="capitalize">\${s.service_type}</span></div>
          <div class="flex gap-2"><span class="text-slate-400 w-28">Weight:</span><span>\${s.weight ? s.weight+' kg' : '—'}</span></div>
          <div class="flex gap-2"><span class="text-slate-400 w-28">Est. Delivery:</span><span>\${fmtDate(s.estimated_delivery)}</span></div>
          \${s.actual_delivery ? \`<div class="flex gap-2"><span class="text-slate-400 w-28">Delivered:</span><span class="text-green-600 font-medium">\${fmtDate(s.actual_delivery)}</span></div>\` : ''}
          \${s.description ? \`<div class="flex gap-2"><span class="text-slate-400 w-28">Description:</span><span>\${s.description}</span></div>\` : ''}
        </div>
      </div>
      \${s.notes ? \`<div class="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-6 text-sm text-amber-800"><i class="fas fa-sticky-note mr-2"></i>\${s.notes}</div>\` : ''}
      <div>
        <h4 class="font-semibold text-slate-700 mb-3 flex items-center gap-2">
          <i class="fas fa-history text-blue-500"></i> Tracking Timeline
        </h4>
        \${timelineHTML || '<p class="text-slate-400 text-sm">No events yet</p>'}
      </div>
      <div class="flex justify-end gap-2 mt-4 pt-4 border-t">
        <button class="btn btn-secondary" onclick="closeModal('detail-modal')">Close</button>
        <button class="btn btn-primary" onclick="closeModal('detail-modal');openStatusModal(\${s.id},'\${s.status}')">
          <i class="fas fa-edit mr-2"></i>Update Status
        </button>
      </div>
    \`;
    openModal('detail-modal');
  } catch(e) {
    toast('Failed to load shipment details', 'error');
  }
}

// ─── Track Package ────────────────────────────────────
async function trackShipment() {
  const tracking = document.getElementById('track-input').value.trim();
  if (!tracking) return;

  document.getElementById('track-result').classList.add('hidden');
  document.getElementById('track-not-found').classList.add('hidden');

  try {
    const res = await axios.get(\`/api/shipments/\${tracking}\`);
    const s = res.data;

    const steps = ['pending','processing','in_transit','out_for_delivery','delivered'];
    const currentIdx = steps.indexOf(s.status);

    const progressHTML = steps.map((step, i) => {
      const done = i <= currentIdx && !['failed','returned'].includes(s.status);
      const current = i === currentIdx;
      const cfg = STATUS_CONFIG[step];
      return \`
        <div class="flex flex-col items-center flex-1 min-w-0">
          <div class="w-10 h-10 rounded-full flex items-center justify-center text-sm mb-2 font-medium \${done ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-400'} \${current ? 'ring-4 ring-blue-200' : ''}">
            <i class="fas \${cfg.icon}"></i>
          </div>
          <div class="text-xs text-center \${done?'text-slate-700 font-medium':'text-slate-400'} leading-tight">\${cfg.label}</div>
        </div>
        \${i<steps.length-1 ? \`<div class="flex-1 h-0.5 mt-5 \${i<currentIdx&&done?'bg-blue-400':'bg-slate-200'} mb-6 max-w-12"></div>\` : ''}
      \`;
    }).join('');

    const events = (s.events||[]).slice().reverse();
    const timelineHTML = events.map((ev, i) => {
      const cfg = STATUS_CONFIG[ev.status]||{icon:'fa-circle',color:'badge-pending'};
      return \`
        <div class="flex gap-3 items-start">
          <div class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
            <i class="fas \${cfg.icon} text-slate-500 text-xs"></i>
          </div>
          <div class="flex-1">
            <div class="flex justify-between items-start">
              <span class="text-sm font-medium text-slate-700">\${ev.description}</span>
              <span class="text-xs text-slate-400 ml-2">\${fmtDate(ev.timestamp)}</span>
            </div>
            \${ev.location?'<div class="text-xs text-slate-400 mt-0.5"><i class="fas fa-map-marker-alt mr-1"></i>'+ev.location+'</div>':''}
          </div>
        </div>
      \`;
    }).join('<div class="w-0.5 h-4 bg-slate-200 ml-4"></div>');

    document.getElementById('track-result').innerHTML = \`
      <div class="stat-card">
        <div class="flex items-start justify-between mb-4">
          <div>
            <div class="font-mono text-lg font-bold text-slate-800">\${s.tracking_number}</div>
            <div class="text-sm text-slate-500">\${s.origin} → \${s.destination}</div>
          </div>
          \${statusBadge(s.status)}
        </div>
        <div class="grid grid-cols-3 gap-4 text-sm mb-6 p-4 bg-slate-50 rounded-xl">
          <div><div class="text-slate-400 text-xs mb-1">Customer</div><div class="font-medium">\${s.customer_name||'—'}</div></div>
          <div><div class="text-slate-400 text-xs mb-1">Carrier</div><div class="font-medium">\${s.carrier}</div></div>
          <div><div class="text-slate-400 text-xs mb-1">Est. Delivery</div><div class="font-medium">\${fmtDate(s.estimated_delivery)}</div></div>
        </div>
        <div class="flex items-center mb-8 px-4">
          \${progressHTML}
        </div>
        <div>
          <h4 class="font-semibold text-slate-700 mb-4">Tracking History</h4>
          <div class="space-y-1">\${timelineHTML || '<p class="text-slate-400 text-sm">No events</p>'}</div>
        </div>
      </div>
    \`;
    document.getElementById('track-result').classList.remove('hidden');
  } catch(e) {
    document.getElementById('track-not-found').classList.remove('hidden');
  }
}

document.getElementById('track-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') trackShipment();
});

// ─── Init ─────────────────────────────────────────────
loadDashboard();
</script>
</body>
</html>`

export default app
