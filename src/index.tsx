import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'
import customersRoute from './routes/customers'
import shipmentsRoute from './routes/shipments'

type Bindings = { DB: D1Database }

const app = new Hono<{ Bindings: Bindings }>()

app.use('*', cors())
app.use('/static/*', serveStatic({ root: './' }))
app.route('/api/customers', customersRoute)
app.route('/api/shipments', shipmentsRoute)

app.get('*', (c) => c.html(HTML))

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>ShipTrack CRM</title>
<script src="https://cdn.tailwindcss.com"></script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css"/>
<script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
<style>
:root{--blue:#3b82f6;--sidebar:#0f172a;--sidebar-hover:#1e293b}
*{box-sizing:border-box}
body{font-family:'Inter',system-ui,sans-serif;background:#f1f5f9;margin:0;color:#1e293b}
/* Sidebar */
.sidebar{width:260px;min-height:100vh;background:var(--sidebar);display:flex;flex-direction:column;transition:width .3s;position:fixed;top:0;left:0;z-index:40;overflow:hidden}
.sidebar-link{display:flex;align-items:center;gap:12px;padding:10px 16px;color:#94a3b8;border-radius:10px;margin:2px 10px;transition:all .18s;cursor:pointer;font-size:14px;font-weight:500;user-select:none}
.sidebar-link:hover{background:#1e293b;color:#e2e8f0}
.sidebar-link.active{background:linear-gradient(135deg,#3b82f6,#6366f1);color:#fff;box-shadow:0 4px 12px rgba(59,130,246,.35)}
.sidebar-link i{width:18px;text-align:center;font-size:15px}
.main{margin-left:260px;min-height:100vh;display:flex;flex-direction:column;transition:margin .3s}
/* Status badges */
.badge{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.02em}
.b-pending{background:#fef9c3;color:#854d0e}.b-processing{background:#dbeafe;color:#1e40af}
.b-in_transit{background:#ede9fe;color:#5b21b6}.b-out_for_delivery{background:#fce7f3;color:#9d174d}
.b-delivered{background:#dcfce7;color:#166534}.b-failed{background:#fee2e2;color:#991b1b}
.b-returned{background:#f3f4f6;color:#374151}
/* Priority */
.p-low{background:#f0fdf4;color:#15803d;border:1px solid #bbf7d0}
.p-medium{background:#fffbeb;color:#92400e;border:1px solid #fde68a}
.p-high{background:#fff7ed;color:#c2410c;border:1px solid #fed7aa}
.p-urgent{background:#fef2f2;color:#b91c1c;border:1px solid #fecaca}
/* Cards */
.card{background:#fff;border-radius:14px;padding:24px;box-shadow:0 1px 4px rgba(0,0,0,.07);border:1px solid #f1f5f9}
.stat-card{background:#fff;border-radius:14px;padding:20px;box-shadow:0 1px 4px rgba(0,0,0,.07)}
/* Table */
.dtable{width:100%;border-collapse:separate;border-spacing:0}
.dtable thead th{background:#f8fafc;padding:10px 14px;text-align:left;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.06em;border-bottom:1px solid #e2e8f0}
.dtable thead th:first-child{border-radius:10px 0 0 0}.dtable thead th:last-child{border-radius:0 10px 0 0}
.dtable tbody tr{transition:background .12s;cursor:pointer}
.dtable tbody tr:hover td{background:#f8fafc}
.dtable tbody td{padding:11px 14px;font-size:13.5px;border-bottom:1px solid #f1f5f9}
/* Modal */
.overlay{display:none;position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:50;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(2px)}
.overlay.open{display:flex;animation:fadein .15s}
.modal{background:#fff;border-radius:18px;width:100%;max-width:640px;max-height:92vh;overflow-y:auto;box-shadow:0 25px 60px rgba(0,0,0,.22)}
@keyframes fadein{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}
/* Timeline */
.tl-item{display:flex;gap:14px;padding:10px 0;position:relative}
.tl-item:not(:last-child)::after{content:'';position:absolute;left:14px;top:36px;bottom:0;width:2px;background:#e2e8f0}
.tl-dot{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;flex-shrink:0;z-index:1}
/* Inputs */
.fi{width:100%;border:1.5px solid #e2e8f0;border-radius:9px;padding:8px 12px;font-size:14px;outline:none;transition:all .2s;background:#fff;color:#1e293b}
.fi:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.12)}
.fl{display:block;font-size:12.5px;font-weight:600;color:#374151;margin-bottom:5px}
.btn{padding:8px 16px;border-radius:9px;font-size:13.5px;font-weight:600;cursor:pointer;transition:all .17s;border:none;display:inline-flex;align-items:center;gap:6px}
.btn-primary{background:#3b82f6;color:#fff}.btn-primary:hover{background:#2563eb;transform:translateY(-1px)}
.btn-secondary{background:#f1f5f9;color:#374151;border:1px solid #e2e8f0}.btn-secondary:hover{background:#e2e8f0}
.btn-danger{background:#fee2e2;color:#991b1b}.btn-danger:hover{background:#fecaca}
.btn-success{background:#dcfce7;color:#166534}.btn-success:hover{background:#bbf7d0}
.btn-warning{background:#fef9c3;color:#854d0e}.btn-warning:hover{background:#fef08a}
/* Tabs */
.tab{padding:7px 14px;border-radius:8px;font-size:13px;font-weight:500;cursor:pointer;transition:all .15s;color:#64748b;border:none;background:transparent}
.tab.active{background:#3b82f6;color:#fff}.tab:hover:not(.active){background:#f1f5f9}
/* Notif */
.notif-dot{width:8px;height:8px;border-radius:50%;background:#ef4444;position:absolute;top:2px;right:2px}
/* Toast */
#toast-area{position:fixed;bottom:24px;right:24px;z-index:200;display:flex;flex-direction:column;gap:8px}
.toast-item{display:flex;align-items:center;gap:10px;padding:12px 18px;border-radius:12px;color:#fff;font-size:13.5px;font-weight:500;box-shadow:0 8px 24px rgba(0,0,0,.18);animation:slidein .2s}
@keyframes slidein{from{transform:translateX(40px);opacity:0}to{transform:translateX(0);opacity:1}}
.toast-success{background:linear-gradient(135deg,#10b981,#059669)}
.toast-error{background:linear-gradient(135deg,#ef4444,#dc2626)}
.toast-info{background:linear-gradient(135deg,#3b82f6,#2563eb)}
.toast-warning{background:linear-gradient(135deg,#f59e0b,#d97706)}
/* Scrollbar */
::-webkit-scrollbar{width:5px}::-webkit-scrollbar-track{background:#f8fafc}::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:3px}
/* Checkbox */
.row-cb{width:16px;height:16px;cursor:pointer;accent-color:#3b82f6}
/* Kbd */
kbd{display:inline-block;padding:2px 6px;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:5px;font-size:11px;font-family:monospace;color:#374151}
/* Help sections */
.help-section{background:#fff;border-radius:14px;padding:24px;margin-bottom:16px;border-left:4px solid #3b82f6;box-shadow:0 1px 4px rgba(0,0,0,.06)}
.help-step{display:flex;gap:16px;padding:12px 0;border-bottom:1px solid #f1f5f9}
.help-step:last-child{border-bottom:none}
.step-num{width:32px;height:32px;border-radius:50%;background:#3b82f6;color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;flex-shrink:0}
/* Notification panel */
.notif-panel{position:absolute;top:52px;right:0;width:360px;background:#fff;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.18);border:1px solid #e2e8f0;z-index:100;display:none;max-height:480px;overflow-y:auto}
.notif-panel.open{display:block;animation:fadein .15s}
/* Print */
@media print{
  .sidebar,.main header,.no-print{display:none!important}
  .main{margin:0}
  #print-label{display:block!important}
}
#print-label{display:none;padding:20px;font-family:monospace}
/* Responsive */
@media(max-width:768px){
  .sidebar{width:64px}.sidebar .sl-label,.sidebar .brand-label{display:none}
  .main{margin-left:64px}
}
/* Bulk bar */
#bulk-bar{display:none;position:sticky;top:0;z-index:10;background:linear-gradient(135deg,#1e293b,#0f172a);color:#fff;border-radius:10px;padding:10px 16px;margin-bottom:12px;align-items:center;gap:12px}
#bulk-bar.show{display:flex}
/* Progress bar */
.progress-bar{height:6px;border-radius:3px;background:#e2e8f0;overflow:hidden}
.progress-fill{height:100%;border-radius:3px;background:linear-gradient(90deg,#3b82f6,#6366f1);transition:width .5s}
/* Carrier badge */
.carrier-fedex{color:#4d148c;font-weight:700}
.carrier-ups{color:#351c15;font-weight:700}
.carrier-dhl{color:#fc0;background:#c00;padding:1px 4px;border-radius:3px;font-size:10px;font-weight:700}
.carrier-usps{color:#004b97;font-weight:700}
/* Fragile */
.fragile-tag{display:inline-flex;align-items:center;gap:3px;font-size:10px;background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;border-radius:4px;padding:1px 5px}
/* Searchbox */
.searchbox{border:1.5px solid #e2e8f0;border-radius:9px;padding:7px 12px 7px 34px;font-size:13.5px;outline:none;transition:all .2s;background:#fff;width:220px}
.searchbox:focus{border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.1);width:280px}
/* Dropdown */
.dropdown{position:relative;display:inline-block}
.dropdown-menu{position:absolute;top:calc(100% + 4px);right:0;background:#fff;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);border:1px solid #e2e8f0;min-width:180px;z-index:20;display:none;overflow:hidden}
.dropdown-menu.open{display:block;animation:fadein .12s}
.dropdown-item{padding:9px 14px;font-size:13.5px;cursor:pointer;color:#374151;display:flex;align-items:center;gap:8px}
.dropdown-item:hover{background:#f8fafc}
.dropdown-item.danger{color:#ef4444}
</style>
</head>
<body>
<div id="app" class="flex">
<!-- Sidebar -->
<aside class="sidebar">
  <div class="p-4 flex items-center gap-3 border-b border-slate-800">
    <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
      <i class="fas fa-shipping-fast text-white text-sm"></i>
    </div>
    <div class="brand-label">
      <div class="text-white font-bold text-sm leading-tight">ShipTrack CRM</div>
      <div class="text-slate-400 text-xs">Logistics Management</div>
    </div>
  </div>
  <div class="px-3 pt-2 pb-1 mt-1">
    <div class="text-slate-500 text-xs font-semibold uppercase tracking-wider px-3 mb-1">Main</div>
  </div>
  <nav class="px-2 space-y-0.5">
    <div class="sidebar-link active" onclick="nav('dashboard')" id="nl-dashboard"><i class="fas fa-tachometer-alt"></i><span class="sl-label">Dashboard</span></div>
    <div class="sidebar-link" onclick="nav('shipments')" id="nl-shipments"><i class="fas fa-boxes"></i><span class="sl-label">Shipments</span></div>
    <div class="sidebar-link" onclick="nav('customers')" id="nl-customers"><i class="fas fa-users"></i><span class="sl-label">Customers</span></div>
    <div class="sidebar-link" onclick="nav('analytics')" id="nl-analytics"><i class="fas fa-chart-line"></i><span class="sl-label">Analytics</span></div>
    <div class="sidebar-link" onclick="nav('track')" id="nl-track"><i class="fas fa-search-location"></i><span class="sl-label">Track Package</span></div>
  </nav>
  <div class="px-3 pt-4 pb-1">
    <div class="text-slate-500 text-xs font-semibold uppercase tracking-wider px-3 mb-1">Support</div>
  </div>
  <nav class="px-2 space-y-0.5">
    <div class="sidebar-link" onclick="nav('help')" id="nl-help"><i class="fas fa-question-circle"></i><span class="sl-label">Help & Guide</span></div>
  </nav>
  <div class="flex-1"></div>
  <div class="p-4 border-t border-slate-800 text-xs text-slate-500">
    <div class="flex items-center gap-2"><i class="fas fa-circle text-green-400 text-xs animate-pulse"></i><span class="sl-label">System Online</span></div>
  </div>
</aside>

<!-- Main Content -->
<main class="main flex flex-col min-h-screen">
  <!-- Topbar -->
  <header class="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between sticky top-0 z-30 no-print">
    <div>
      <h1 id="ptitle" class="text-lg font-bold text-slate-800 leading-tight">Dashboard</h1>
      <p id="psub" class="text-xs text-slate-500">Overview of your logistics operations</p>
    </div>
    <div class="flex items-center gap-2">
      <div class="relative">
        <i class="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
        <input type="text" id="gsearch" class="searchbox" placeholder="Search..." oninput="onSearch(this.value)" onkeydown="if(e&&e.key==='Escape')this.value=''"/>
      </div>
      <!-- Notifications bell -->
      <div class="relative">
        <button id="notif-btn" class="btn btn-secondary relative px-3" onclick="toggleNotifPanel()">
          <i class="fas fa-bell text-slate-500"></i>
          <span id="notif-badge" class="hidden absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold"></span>
        </button>
        <!-- Notification Panel -->
        <div id="notif-panel" class="notif-panel">
          <div class="flex items-center justify-between p-4 border-b sticky top-0 bg-white z-10">
            <span class="font-semibold text-slate-800 text-sm">Notifications</span>
            <button class="text-xs text-blue-500 hover:underline" onclick="markAllRead()">Mark all read</button>
          </div>
          <div id="notif-list" class="p-2"></div>
        </div>
      </div>
      <!-- Actions dropdown -->
      <div class="dropdown">
        <button class="btn btn-secondary px-3" onclick="toggleDropdown('actions-dd')"><i class="fas fa-download text-slate-500"></i></button>
        <div id="actions-dd" class="dropdown-menu">
          <div class="dropdown-item" onclick="exportCSV('shipments');closeDropdown('actions-dd')"><i class="fas fa-file-csv text-green-500"></i> Export Shipments CSV</div>
          <div class="dropdown-item" onclick="exportCSV('customers');closeDropdown('actions-dd')"><i class="fas fa-file-csv text-blue-500"></i> Export Customers CSV</div>
        </div>
      </div>
      <button id="add-btn" class="btn btn-primary" onclick="onAddClick()">
        <i class="fas fa-plus"></i><span id="add-label">New Shipment</span>
      </button>
    </div>
  </header>

  <div class="flex-1 p-6 overflow-y-auto">

    <!-- DASHBOARD -->
    <div id="page-dashboard">
      <div id="stats-grid" class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5"></div>
      <div id="alerts-bar" class="hidden mb-4"></div>
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div class="lg:col-span-2 card">
          <div class="flex items-center justify-between mb-4">
            <h3 class="font-semibold text-slate-700">Monthly Shipments</h3>
            <span class="text-xs text-slate-400">Last 6 months</span>
          </div>
          <canvas id="monthlyChart" height="180"></canvas>
        </div>
        <div class="card">
          <div class="flex items-center justify-between mb-3">
            <h3 class="font-semibold text-slate-700">Status Breakdown</h3>
          </div>
          <canvas id="statusChart" height="220"></canvas>
        </div>
        <div class="lg:col-span-2 card">
          <h3 class="font-semibold text-slate-700 mb-3">Carrier Performance</h3>
          <div id="carrier-perf" class="space-y-3"></div>
        </div>
        <div class="card">
          <h3 class="font-semibold text-slate-700 mb-3">Recent Activity</h3>
          <div id="recent-list" class="space-y-2"></div>
        </div>
      </div>
    </div>

    <!-- SHIPMENTS -->
    <div id="page-shipments" class="hidden">
      <!-- Bulk bar -->
      <div id="bulk-bar">
        <i class="fas fa-check-square"></i>
        <span id="bulk-count" class="font-semibold">0 selected</span>
        <div class="flex-1"></div>
        <button class="btn btn-warning text-xs" onclick="openBulkStatusModal()"><i class="fas fa-edit"></i> Update Status</button>
        <button class="btn btn-danger text-xs" onclick="bulkDelete()"><i class="fas fa-trash"></i> Delete</button>
        <button class="btn btn-secondary text-xs" onclick="clearSelection()"><i class="fas fa-times"></i></button>
      </div>
      <div class="card">
        <div class="flex flex-wrap gap-2 mb-4 items-center">
          <div id="status-tabs" class="flex flex-wrap gap-1 flex-1"></div>
          <!-- Advanced filters -->
          <div class="dropdown">
            <button class="btn btn-secondary text-xs" onclick="toggleDropdown('filter-dd')"><i class="fas fa-filter"></i> Filters <span id="filter-count" class="hidden bg-blue-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">0</span></button>
            <div id="filter-dd" class="dropdown-menu" style="min-width:260px;padding:14px">
              <div class="mb-3">
                <label class="fl">Carrier</label>
                <select id="f-carrier" class="fi text-xs" onchange="applyFilters()">
                  <option value="">All Carriers</option>
                  <option>FedEx</option><option>UPS</option><option>DHL</option><option>USPS</option><option>Amazon Logistics</option><option>Other</option>
                </select>
              </div>
              <div class="mb-3">
                <label class="fl">Priority</label>
                <select id="f-priority" class="fi text-xs" onchange="applyFilters()">
                  <option value="">All Priorities</option>
                  <option value="urgent">Urgent</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
                </select>
              </div>
              <div class="mb-3">
                <label class="fl">From Date</label>
                <input id="f-from" type="date" class="fi text-xs" onchange="applyFilters()"/>
              </div>
              <div>
                <label class="fl">To Date</label>
                <input id="f-to" type="date" class="fi text-xs" onchange="applyFilters()"/>
              </div>
              <button class="btn btn-secondary text-xs w-full mt-3" onclick="clearFilters()"><i class="fas fa-undo mr-1"></i>Clear Filters</button>
            </div>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="dtable">
            <thead>
              <tr>
                <th><input type="checkbox" class="row-cb" id="select-all" onclick="toggleSelectAll(this)"/></th>
                <th>Tracking #</th>
                <th>Customer</th>
                <th>Route</th>
                <th>Carrier</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Est. Delivery</th>
                <th class="no-print">Actions</th>
              </tr>
            </thead>
            <tbody id="ship-tbody"></tbody>
          </table>
        </div>
        <div id="ship-empty" class="hidden text-center py-16 text-slate-400">
          <i class="fas fa-box-open text-5xl mb-3 opacity-20"></i>
          <p class="text-base font-medium">No shipments found</p>
          <p class="text-sm">Try adjusting your filters or create a new shipment</p>
        </div>
        <div id="ship-count" class="text-xs text-slate-400 mt-3 text-right"></div>
      </div>
    </div>

    <!-- CUSTOMERS -->
    <div id="page-customers" class="hidden">
      <div class="card">
        <div class="overflow-x-auto">
          <table class="dtable">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Company</th>
                <th>Address</th>
                <th>Shipments</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="cust-tbody"></tbody>
          </table>
        </div>
        <div id="cust-empty" class="hidden text-center py-16 text-slate-400">
          <i class="fas fa-users text-5xl mb-3 opacity-20"></i>
          <p class="font-medium">No customers found</p>
        </div>
      </div>
    </div>

    <!-- ANALYTICS -->
    <div id="page-analytics" class="hidden">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        <div class="card">
          <h3 class="font-semibold text-slate-700 mb-4">Carrier Delivery Rate</h3>
          <canvas id="carrierChart" height="220"></canvas>
        </div>
        <div class="card">
          <h3 class="font-semibold text-slate-700 mb-4">Service Type Distribution</h3>
          <canvas id="serviceChart" height="220"></canvas>
        </div>
      </div>
      <div class="card mb-5">
        <h3 class="font-semibold text-slate-700 mb-4">Monthly Trend — Shipments vs Delivered</h3>
        <canvas id="trendChart" height="160"></canvas>
      </div>
      <div id="analytics-kpis" class="grid grid-cols-2 lg:grid-cols-4 gap-4"></div>
    </div>

    <!-- TRACK -->
    <div id="page-track" class="hidden">
      <div class="max-w-2xl mx-auto">
        <div class="card mb-5">
          <h3 class="font-semibold text-slate-700 mb-1">Track a Package</h3>
          <p class="text-sm text-slate-400 mb-3">Enter a tracking number or shipment ID</p>
          <div class="flex gap-3">
            <div class="relative flex-1">
              <i class="fas fa-barcode absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
              <input id="track-input" type="text" class="fi pl-9" placeholder="e.g. TRK-123456"/>
            </div>
            <button class="btn btn-primary" onclick="trackShipment()"><i class="fas fa-search"></i> Track</button>
          </div>
        </div>
        <div id="track-result" class="hidden"></div>
        <div id="track-not-found" class="hidden card text-center py-12 text-slate-400">
          <i class="fas fa-ghost text-4xl mb-3 opacity-20"></i>
          <p class="font-medium">No shipment found</p>
          <p class="text-sm">Check the tracking number and try again</p>
        </div>
      </div>
    </div>

    <!-- HELP -->
    <div id="page-help" class="hidden max-w-4xl">
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div class="card text-center cursor-pointer hover:border-blue-300 border-2 border-transparent transition-all" onclick="scrollToSection('qs-dashboard')">
          <i class="fas fa-tachometer-alt text-3xl text-blue-500 mb-2"></i>
          <div class="font-semibold text-slate-700">Dashboard</div>
          <div class="text-xs text-slate-400 mt-1">Overview & KPIs</div>
        </div>
        <div class="card text-center cursor-pointer hover:border-blue-300 border-2 border-transparent transition-all" onclick="scrollToSection('qs-shipments')">
          <i class="fas fa-boxes text-3xl text-indigo-500 mb-2"></i>
          <div class="font-semibold text-slate-700">Shipments</div>
          <div class="text-xs text-slate-400 mt-1">Create & track shipments</div>
        </div>
        <div class="card text-center cursor-pointer hover:border-blue-300 border-2 border-transparent transition-all" onclick="scrollToSection('qs-customers')">
          <i class="fas fa-users text-3xl text-green-500 mb-2"></i>
          <div class="font-semibold text-slate-700">Customers</div>
          <div class="text-xs text-slate-400 mt-1">Manage your customers</div>
        </div>
      </div>

      <div id="qs-dashboard" class="help-section">
        <h2 class="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2"><i class="fas fa-tachometer-alt text-blue-500"></i> Dashboard</h2>
        <p class="text-sm text-slate-500 mb-4">The Dashboard gives you a real-time overview of your entire shipping operation.</p>
        <div class="help-step"><div class="step-num">1</div><div><div class="font-semibold text-sm">KPI Cards (top row)</div><div class="text-sm text-slate-500 mt-1">Shows Total Shipments, In Transit, Delivered, and Pending counts. These update in real-time as you add and update shipments.</div></div></div>
        <div class="help-step"><div class="step-num">2</div><div><div class="font-semibold text-sm">Monthly Chart</div><div class="text-sm text-slate-500 mt-1">A bar chart showing total vs. delivered shipments per month for the past 6 months. Useful for spotting seasonal trends.</div></div></div>
        <div class="help-step"><div class="step-num">3</div><div><div class="font-semibold text-sm">Status Donut Chart</div><div class="text-sm text-slate-500 mt-1">Visual breakdown of shipments by current status. Hover to see exact counts and percentages.</div></div></div>
        <div class="help-step"><div class="step-num">4</div><div><div class="font-semibold text-sm">Carrier Performance</div><div class="text-sm text-slate-500 mt-1">See how each carrier is performing by delivery rate. A progress bar shows the % of shipments successfully delivered per carrier.</div></div></div>
        <div class="help-step"><div class="step-num">5</div><div><div class="font-semibold text-sm">Overdue Alert Banner</div><div class="text-sm text-slate-500 mt-1">If any shipments are past their estimated delivery date, a red alert banner appears at the top. Click it to view overdue shipments.</div></div></div>
      </div>

      <div id="qs-shipments" class="help-section">
        <h2 class="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2"><i class="fas fa-boxes text-indigo-500"></i> Managing Shipments</h2>
        <p class="text-sm text-slate-500 mb-4">The Shipments page is the core of ShipTrack. Here you can create, view, edit, and delete shipments.</p>
        <div class="help-step"><div class="step-num">1</div><div><div class="font-semibold text-sm">Create a Shipment</div><div class="text-sm text-slate-500 mt-1">Click the <strong class="text-blue-600">+ New Shipment</strong> button in the top right. Fill in the required fields: <em>Customer, Origin, Destination, Carrier</em>. Optionally add weight, service type, priority, fragile flag, and estimated delivery. A unique tracking number is auto-generated.</div></div></div>
        <div class="help-step"><div class="step-num">2</div><div><div class="font-semibold text-sm">Filter & Search</div><div class="text-sm text-slate-500 mt-1">Use the <strong>status tabs</strong> (All, Pending, In Transit, etc.) to filter by status. Use the <strong>Filters</strong> button to filter by carrier, priority, or date range. Use the <strong>search bar</strong> at the top to search by tracking number, customer name, origin, destination, or reference number.</div></div></div>
        <div class="help-step"><div class="step-num">3</div><div><div class="font-semibold text-sm">Update Shipment Status</div><div class="text-sm text-slate-500 mt-1">Click the <kbd><i class="fas fa-edit"></i></kbd> icon on any shipment row to open the Status Update dialog. Select the new status, optionally add a current location and note. Every status change is automatically recorded in the shipment's tracking timeline.</div></div></div>
        <div class="help-step"><div class="step-num">4</div><div><div class="font-semibold text-sm">View Full Details & Timeline</div><div class="text-sm text-slate-500 mt-1">Click anywhere on a shipment row to open the full detail panel. It shows customer info, shipment specs, and a complete chronological event timeline with locations and timestamps.</div></div></div>
        <div class="help-step"><div class="step-num">5</div><div><div class="font-semibold text-sm">Bulk Actions</div><div class="text-sm text-slate-500 mt-1">Check the checkboxes on the left of multiple shipment rows. A bulk action bar appears at the top. You can bulk-update the status of all selected shipments or bulk-delete them at once.</div></div></div>
        <div class="help-step"><div class="step-num">6</div><div><div class="font-semibold text-sm">Print Shipping Label</div><div class="text-sm text-slate-500 mt-1">Open the shipment detail view, then click the <strong>Print Label</strong> button. This generates a clean printable label with barcode-style tracking number, addresses, carrier info, and priority level.</div></div></div>
        <div class="help-step"><div class="step-num">7</div><div><div class="font-semibold text-sm">Export CSV</div><div class="text-sm text-slate-500 mt-1">Click the <kbd><i class="fas fa-download"></i></kbd> button in the top bar and select <em>Export Shipments CSV</em> to download all shipments as a spreadsheet. Handy for reporting or backup.</div></div></div>
        <div class="help-step"><div class="step-num">8</div><div><div class="font-semibold text-sm">Priority Flags</div><div class="text-sm text-slate-500 mt-1">Each shipment has a priority: <span class="badge p-low">Low</span> <span class="badge p-medium">Medium</span> <span class="badge p-high">High</span> <span class="badge p-urgent">Urgent</span>. Urgent and High priority shipments are sorted to the top of the list automatically.</div></div></div>
      </div>

      <div id="qs-customers" class="help-section">
        <h2 class="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2"><i class="fas fa-users text-green-500"></i> Managing Customers</h2>
        <p class="text-sm text-slate-500 mb-4">Customers are linked to shipments. Add customers first before creating shipments.</p>
        <div class="help-step"><div class="step-num">1</div><div><div class="font-semibold text-sm">Add a Customer</div><div class="text-sm text-slate-500 mt-1">Go to the <strong>Customers</strong> page and click <strong>+ New Customer</strong>. Required fields: Name and Email. Optional: Phone, Company, Address.</div></div></div>
        <div class="help-step"><div class="step-num">2</div><div><div class="font-semibold text-sm">Edit or Delete</div><div class="text-sm text-slate-500 mt-1">Use the <kbd><i class="fas fa-pen"></i></kbd> icon to edit customer details or <kbd><i class="fas fa-trash"></i></kbd> to remove them. Deleting a customer will remove all associated shipments.</div></div></div>
        <div class="help-step"><div class="step-num">3</div><div><div class="font-semibold text-sm">Shipment Count</div><div class="text-sm text-slate-500 mt-1">Each customer row shows how many shipments are associated with them. Click the count badge to go to the shipments page filtered by that customer.</div></div></div>
      </div>

      <div id="qs-analytics" class="help-section">
        <h2 class="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2"><i class="fas fa-chart-line text-purple-500"></i> Analytics</h2>
        <p class="text-sm text-slate-500 mb-4">Gain deeper insights into your logistics performance.</p>
        <div class="help-step"><div class="step-num">1</div><div><div class="font-semibold text-sm">Carrier Delivery Rate</div><div class="text-sm text-slate-500 mt-1">Bar chart showing each carrier's delivery success rate. Identify which carriers are most reliable.</div></div></div>
        <div class="help-step"><div class="step-num">2</div><div><div class="font-semibold text-sm">Service Type Distribution</div><div class="text-sm text-slate-500 mt-1">Donut chart showing the split between Standard, Express, Overnight, and Economy shipments.</div></div></div>
        <div class="help-step"><div class="step-num">3</div><div><div class="font-semibold text-sm">Monthly Trend</div><div class="text-sm text-slate-500 mt-1">Line chart overlaying total shipments vs. delivered shipments over time. Helps you spot delivery performance trends.</div></div></div>
        <div class="help-step"><div class="step-num">4</div><div><div class="font-semibold text-sm">KPI Metrics</div><div class="text-sm text-slate-500 mt-1">Overall delivery rate %, average delivery days, total customers, and overdue shipments count.</div></div></div>
      </div>

      <div class="help-section">
        <h2 class="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2"><i class="fas fa-bell text-yellow-500"></i> Notifications</h2>
        <p class="text-sm text-slate-500 mb-4">ShipTrack auto-generates notifications for key shipment events.</p>
        <div class="help-step"><div class="step-num">1</div><div><div class="font-semibold text-sm">Bell Icon</div><div class="text-sm text-slate-500 mt-1">The bell icon in the top bar shows a red badge when you have unread notifications. Click it to open the notification panel.</div></div></div>
        <div class="help-step"><div class="step-num">2</div><div><div class="font-semibold text-sm">Auto Notifications</div><div class="text-sm text-slate-500 mt-1">Notifications are created automatically when: a shipment is created, delivered, fails, or is returned. You can mark all as read with one click.</div></div></div>
      </div>

      <div class="help-section">
        <h2 class="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2"><i class="fas fa-keyboard text-slate-500"></i> Keyboard Shortcuts</h2>
        <div class="grid grid-cols-2 gap-2 mt-3">
          <div class="flex items-center justify-between text-sm p-2 bg-slate-50 rounded-lg"><span class="text-slate-600">New Shipment</span><div class="flex gap-1"><kbd>N</kbd></div></div>
          <div class="flex items-center justify-between text-sm p-2 bg-slate-50 rounded-lg"><span class="text-slate-600">Go to Dashboard</span><div class="flex gap-1"><kbd>G</kbd><kbd>D</kbd></div></div>
          <div class="flex items-center justify-between text-sm p-2 bg-slate-50 rounded-lg"><span class="text-slate-600">Go to Shipments</span><div class="flex gap-1"><kbd>G</kbd><kbd>S</kbd></div></div>
          <div class="flex items-center justify-between text-sm p-2 bg-slate-50 rounded-lg"><span class="text-slate-600">Go to Customers</span><div class="flex gap-1"><kbd>G</kbd><kbd>C</kbd></div></div>
          <div class="flex items-center justify-between text-sm p-2 bg-slate-50 rounded-lg"><span class="text-slate-600">Focus Search</span><div class="flex gap-1"><kbd>/</kbd></div></div>
          <div class="flex items-center justify-between text-sm p-2 bg-slate-50 rounded-lg"><span class="text-slate-600">Close Modal</span><div class="flex gap-1"><kbd>Esc</kbd></div></div>
        </div>
      </div>

      <div class="help-section">
        <h2 class="text-lg font-bold text-slate-800 mb-2 flex items-center gap-2"><i class="fas fa-route text-blue-500"></i> Shipment Status Flow</h2>
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <span class="badge b-pending">Pending</span><i class="fas fa-arrow-right text-slate-300"></i>
          <span class="badge b-processing">Processing</span><i class="fas fa-arrow-right text-slate-300"></i>
          <span class="badge b-in_transit">In Transit</span><i class="fas fa-arrow-right text-slate-300"></i>
          <span class="badge b-out_for_delivery">Out for Delivery</span><i class="fas fa-arrow-right text-slate-300"></i>
          <span class="badge b-delivered">Delivered</span>
        </div>
        <p class="text-xs text-slate-400 mt-3">Shipments can also move to <span class="badge b-failed">Failed</span> or <span class="badge b-returned">Returned</span> at any point.</p>
      </div>
    </div>

  </div><!-- /content -->
</main>
</div><!-- /app -->

<!-- Print Label (hidden until print) -->
<div id="print-label"></div>

<!-- MODALS -->
<!-- Shipment Modal -->
<div id="m-shipment" class="overlay" onclick="closeOverlay(event,'m-shipment')">
  <div class="modal">
    <div class="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
      <h2 id="m-ship-title" class="text-base font-bold text-slate-800">New Shipment</h2>
      <button onclick="closeModal('m-shipment')" class="text-slate-400 hover:text-slate-600 w-7 h-7 flex items-center justify-center rounded-full hover:bg-slate-100"><i class="fas fa-times"></i></button>
    </div>
    <form id="ship-form" class="p-5 space-y-4" onsubmit="submitShipment(event)">
      <input type="hidden" id="s-id"/>
      <div class="grid grid-cols-2 gap-4">
        <div class="col-span-2">
          <label class="fl">Customer *</label>
          <select id="s-cust" class="fi" required></select>
        </div>
        <div>
          <label class="fl">Origin *</label>
          <input id="s-origin" class="fi" placeholder="City, State" required/>
        </div>
        <div>
          <label class="fl">Destination *</label>
          <input id="s-dest" class="fi" placeholder="City, State" required/>
        </div>
        <div>
          <label class="fl">Carrier *</label>
          <select id="s-carrier" class="fi" required>
            <option value="">Select carrier</option>
            <option>FedEx</option><option>UPS</option><option>DHL</option>
            <option>USPS</option><option>Amazon Logistics</option><option>Other</option>
          </select>
        </div>
        <div>
          <label class="fl">Service Type</label>
          <select id="s-svc" class="fi">
            <option value="standard">Standard</option>
            <option value="express">Express</option>
            <option value="overnight">Overnight</option>
            <option value="economy">Economy</option>
          </select>
        </div>
        <div>
          <label class="fl">Priority</label>
          <select id="s-prio" class="fi">
            <option value="low">Low</option>
            <option value="medium" selected>Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
        <div>
          <label class="fl">Weight (kg)</label>
          <input id="s-weight" type="number" step="0.1" class="fi" placeholder="0.0"/>
        </div>
        <div>
          <label class="fl">Est. Delivery Date</label>
          <input id="s-eta" type="date" class="fi"/>
        </div>
        <div>
          <label class="fl">Insurance Value ($)</label>
          <input id="s-insure" type="number" step="0.01" class="fi" placeholder="0.00"/>
        </div>
        <div>
          <label class="fl">Reference Number</label>
          <input id="s-ref" class="fi" placeholder="REF-000"/>
        </div>
        <div class="col-span-2">
          <label class="fl">Package Description</label>
          <input id="s-desc" class="fi" placeholder="Brief description of contents"/>
        </div>
        <div class="col-span-2">
          <label class="fl">Notes</label>
          <textarea id="s-notes" class="fi" rows="2" placeholder="Internal notes..."></textarea>
        </div>
        <div class="col-span-2 flex items-center gap-2">
          <input type="checkbox" id="s-fragile" class="row-cb"/>
          <label for="s-fragile" class="text-sm text-slate-600 cursor-pointer">Fragile / Handle with Care</label>
        </div>
      </div>
      <div class="flex justify-end gap-3 pt-2">
        <button type="button" class="btn btn-secondary" onclick="closeModal('m-shipment')">Cancel</button>
        <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Save Shipment</button>
      </div>
    </form>
  </div>
</div>

<!-- Customer Modal -->
<div id="m-customer" class="overlay" onclick="closeOverlay(event,'m-customer')">
  <div class="modal" style="max-width:520px">
    <div class="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
      <h2 id="m-cust-title" class="text-base font-bold text-slate-800">New Customer</h2>
      <button onclick="closeModal('m-customer')" class="text-slate-400 hover:text-slate-600 w-7 h-7 flex items-center justify-center rounded-full hover:bg-slate-100"><i class="fas fa-times"></i></button>
    </div>
    <form id="cust-form" class="p-5 space-y-4" onsubmit="submitCustomer(event)">
      <input type="hidden" id="c-id"/>
      <div class="grid grid-cols-2 gap-4">
        <div><label class="fl">Name *</label><input id="c-name" class="fi" required/></div>
        <div><label class="fl">Email *</label><input id="c-email" type="email" class="fi" required/></div>
        <div><label class="fl">Phone</label><input id="c-phone" class="fi" placeholder="+1-555-0000"/></div>
        <div><label class="fl">Company</label><input id="c-company" class="fi" placeholder="Company name"/></div>
        <div class="col-span-2"><label class="fl">Address</label><input id="c-addr" class="fi" placeholder="Full address"/></div>
      </div>
      <div class="flex justify-end gap-3 pt-2">
        <button type="button" class="btn btn-secondary" onclick="closeModal('m-customer')">Cancel</button>
        <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Save</button>
      </div>
    </form>
  </div>
</div>

<!-- Status Modal -->
<div id="m-status" class="overlay" onclick="closeOverlay(event,'m-status')">
  <div class="modal" style="max-width:420px">
    <div class="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
      <h2 class="text-base font-bold text-slate-800">Update Status</h2>
      <button onclick="closeModal('m-status')" class="text-slate-400 hover:text-slate-600 w-7 h-7 flex items-center justify-center rounded-full hover:bg-slate-100"><i class="fas fa-times"></i></button>
    </div>
    <div class="p-5 space-y-4">
      <input type="hidden" id="st-id"/>
      <div><label class="fl">New Status</label>
        <select id="st-status" class="fi">
          <option value="pending">⏳ Pending</option>
          <option value="processing">⚙️ Processing</option>
          <option value="in_transit">🚛 In Transit</option>
          <option value="out_for_delivery">🚚 Out for Delivery</option>
          <option value="delivered">✅ Delivered</option>
          <option value="failed">❌ Failed</option>
          <option value="returned">↩️ Returned</option>
        </select>
      </div>
      <div><label class="fl">Current Location</label><input id="st-loc" class="fi" placeholder="City, State"/></div>
      <div><label class="fl">Note</label><input id="st-note" class="fi" placeholder="Optional note..."/></div>
      <div class="flex justify-end gap-3">
        <button class="btn btn-secondary" onclick="closeModal('m-status')">Cancel</button>
        <button class="btn btn-primary" onclick="submitStatus()"><i class="fas fa-check"></i> Update</button>
      </div>
    </div>
  </div>
</div>

<!-- Bulk Status Modal -->
<div id="m-bulk" class="overlay" onclick="closeOverlay(event,'m-bulk')">
  <div class="modal" style="max-width:380px">
    <div class="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
      <h2 class="text-base font-bold text-slate-800">Bulk Status Update</h2>
      <button onclick="closeModal('m-bulk')" class="text-slate-400 hover:text-slate-600"><i class="fas fa-times"></i></button>
    </div>
    <div class="p-5 space-y-4">
      <p id="bulk-info" class="text-sm text-slate-500"></p>
      <div><label class="fl">Set Status To</label>
        <select id="bulk-status" class="fi">
          <option value="pending">⏳ Pending</option>
          <option value="processing">⚙️ Processing</option>
          <option value="in_transit">🚛 In Transit</option>
          <option value="out_for_delivery">🚚 Out for Delivery</option>
          <option value="delivered">✅ Delivered</option>
          <option value="failed">❌ Failed</option>
          <option value="returned">↩️ Returned</option>
        </select>
      </div>
      <div class="flex justify-end gap-3">
        <button class="btn btn-secondary" onclick="closeModal('m-bulk')">Cancel</button>
        <button class="btn btn-primary" onclick="submitBulkStatus()"><i class="fas fa-check"></i> Apply</button>
      </div>
    </div>
  </div>
</div>

<!-- Detail Modal -->
<div id="m-detail" class="overlay" onclick="closeOverlay(event,'m-detail')">
  <div class="modal" style="max-width:720px">
    <div class="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
      <h2 class="text-base font-bold text-slate-800">Shipment Details</h2>
      <button onclick="closeModal('m-detail')" class="text-slate-400 hover:text-slate-600 w-7 h-7 flex items-center justify-center rounded-full hover:bg-slate-100"><i class="fas fa-times"></i></button>
    </div>
    <div id="detail-body" class="p-5"></div>
  </div>
</div>

<div id="toast-area"></div>

<script>
// ═══════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════
let page = 'dashboard';
let ships = [], custs = [];
let statusFilter = 'all', searchQ = '';
let filterCarrier = '', filterPriority = '', filterFrom = '', filterTo = '';
let selectedIds = new Set();
let charts = {};
let notifOpen = false;

// ═══════════════════════════════════════════════════
// NAVIGATION
// ═══════════════════════════════════════════════════
function nav(p) {
  page = p;
  document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
  document.getElementById('nl-'+p).classList.add('active');
  ['dashboard','shipments','customers','analytics','track','help'].forEach(x =>
    document.getElementById('page-'+x).classList.toggle('hidden', x !== p));
  const info = {
    dashboard:  ['Dashboard',      'Overview of your logistics operations'],
    shipments:  ['Shipments',      'Manage and track all your shipments'],
    customers:  ['Customers',      'Manage your customer database'],
    analytics:  ['Analytics',      'In-depth performance metrics and trends'],
    track:      ['Track Package',  'Real-time shipment tracking by tracking number'],
    help:       ['Help & Guide',   'Instructions and tips for using ShipTrack CRM']
  };
  document.getElementById('ptitle').textContent = info[p][0];
  document.getElementById('psub').textContent   = info[p][1];
  const ab = document.getElementById('add-btn');
  const al = document.getElementById('add-label');
  if (p === 'customers') { al.textContent = 'New Customer'; ab.style.display = ''; }
  else if (p === 'track' || p === 'help' || p === 'analytics') { ab.style.display = 'none'; }
  else { al.textContent = 'New Shipment'; ab.style.display = ''; }
  document.getElementById('gsearch').value = ''; searchQ = '';
  closeAllDropdowns();
  if (p === 'dashboard')  loadDashboard();
  else if (p === 'shipments') loadShipments();
  else if (p === 'customers') loadCustomers();
  else if (p === 'analytics') loadAnalytics();
}
function onAddClick() {
  if (page === 'customers') openCustModal();
  else openShipModal();
}

// ═══════════════════════════════════════════════════
// TOAST
// ═══════════════════════════════════════════════════
function toast(msg, type='success') {
  const icons = {success:'check-circle',error:'exclamation-circle',info:'info-circle',warning:'exclamation-triangle'};
  const t = document.createElement('div');
  t.className = 'toast-item toast-'+type;
  t.innerHTML = '<i class="fas fa-'+icons[type]+'"></i>'+msg;
  document.getElementById('toast-area').appendChild(t);
  setTimeout(() => { t.style.opacity='0'; t.style.transform='translateX(40px)'; t.style.transition='all .3s'; setTimeout(()=>t.remove(),300); }, 3200);
}

// ═══════════════════════════════════════════════════
// MODAL
// ═══════════════════════════════════════════════════
function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
function closeOverlay(e, id) { if (e.target.id === id) closeModal(id); }

// ═══════════════════════════════════════════════════
// DROPDOWN
// ═══════════════════════════════════════════════════
function toggleDropdown(id) {
  const el = document.getElementById(id);
  el.classList.toggle('open');
}
function closeDropdown(id) { document.getElementById(id)?.classList.remove('open'); }
function closeAllDropdowns() {
  document.querySelectorAll('.dropdown-menu.open').forEach(d => d.classList.remove('open'));
}
document.addEventListener('click', e => {
  if (!e.target.closest('.dropdown')) closeAllDropdowns();
  if (!e.target.closest('#notif-btn') && !e.target.closest('#notif-panel')) {
    document.getElementById('notif-panel').classList.remove('open');
    notifOpen = false;
  }
});

// ═══════════════════════════════════════════════════
// STATUS / PRIORITY HELPERS
// ═══════════════════════════════════════════════════
const SC = {
  pending:          { label:'Pending',          icon:'fa-clock',          cls:'b-pending' },
  processing:       { label:'Processing',       icon:'fa-cog fa-spin',    cls:'b-processing' },
  in_transit:       { label:'In Transit',       icon:'fa-truck',          cls:'b-in_transit' },
  out_for_delivery: { label:'Out for Delivery', icon:'fa-shipping-fast',  cls:'b-out_for_delivery' },
  delivered:        { label:'Delivered',        icon:'fa-check-circle',   cls:'b-delivered' },
  failed:           { label:'Failed',           icon:'fa-times-circle',   cls:'b-failed' },
  returned:         { label:'Returned',         icon:'fa-undo',           cls:'b-returned' }
};
const PC = {
  low:    { label:'Low',    cls:'p-low',    icon:'fa-arrow-down' },
  medium: { label:'Medium', cls:'p-medium', icon:'fa-minus' },
  high:   { label:'High',   cls:'p-high',   icon:'fa-arrow-up' },
  urgent: { label:'Urgent', cls:'p-urgent', icon:'fa-exclamation' }
};
function sb(s) {
  const c = SC[s]||{label:s,icon:'fa-circle',cls:''};
  return '<span class="badge '+c.cls+'"><i class="fas '+c.icon+'"></i>'+c.label+'</span>';
}
function pb(p) {
  const c = PC[p]||{label:p,cls:'',icon:'fa-minus'};
  return '<span class="badge '+c.cls+'"><i class="fas '+c.icon+'"></i>'+c.label+'</span>';
}
function fd(d) {
  if (!d) return '—';
  const dt = new Date(d);
  return dt.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
}
function isOverdue(s) {
  if (!s.estimated_delivery) return false;
  if (['delivered','failed','returned'].includes(s.status)) return false;
  return new Date(s.estimated_delivery) < new Date();
}

// ═══════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════
async function loadDashboard() {
  try {
    const [sRes, _] = await Promise.all([axios.get('/api/shipments/stats/summary'), loadCustsData()]);
    const d = sRes.data;
    const sc = {};
    (d.byStatus||[]).forEach(r => sc[r.status] = r.count);

    document.getElementById('stats-grid').innerHTML = [
      { l:'Total Shipments', v:d.total,                      i:'fa-boxes',        g:'from-blue-400 to-blue-600',   s:'All shipments' },
      { l:'In Transit',      v:sc.in_transit||0,             i:'fa-truck',        g:'from-indigo-400 to-purple-600',s:'Currently moving' },
      { l:'Delivered',       v:sc.delivered||0,              i:'fa-check-circle', g:'from-green-400 to-emerald-600',s:'Successfully done' },
      { l:'Overdue',         v:d.overdue||0,                 i:'fa-exclamation-triangle',g:'from-red-400 to-rose-600',s:'Past est. delivery' }
    ].map(s=>'<div class="stat-card flex items-center gap-4 hover:shadow-md transition-shadow cursor-default">'
      +'<div class="w-12 h-12 rounded-2xl bg-gradient-to-br '+s.g+' flex items-center justify-center flex-shrink-0 shadow-sm">'
      +'<i class="fas '+s.i+' text-white text-lg"></i></div>'
      +'<div><div class="text-2xl font-bold text-slate-800">'+s.v+'</div>'
      +'<div class="text-sm font-semibold text-slate-600">'+s.l+'</div>'
      +'<div class="text-xs text-slate-400">'+s.s+'</div></div></div>'
    ).join('');

    // Overdue alert
    const ab = document.getElementById('alerts-bar');
    if (d.overdue > 0) {
      ab.classList.remove('hidden');
      ab.innerHTML = '<div class="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-3 cursor-pointer" onclick="nav(\'shipments\')">'
        +'<i class="fas fa-exclamation-triangle text-red-500 text-lg"></i>'
        +'<div class="flex-1"><div class="font-semibold text-red-700 text-sm">'+d.overdue+' Overdue Shipment'+(d.overdue>1?'s':'')+'</div>'
        +'<div class="text-xs text-red-500">Past estimated delivery date — click to view</div></div>'
        +'<i class="fas fa-arrow-right text-red-400"></i></div>';
    } else ab.classList.add('hidden');

    // Monthly Chart
    const mon = d.monthly||[];
    const monLabels = mon.map(m=>{ const [y,mo]=m.month.split('-'); return new Date(y,mo-1).toLocaleDateString('en-US',{month:'short'}); });
    if (charts.monthly) charts.monthly.destroy();
    charts.monthly = new Chart(document.getElementById('monthlyChart'),{
      type:'bar',
      data:{labels:monLabels,datasets:[
        {label:'Total',data:mon.map(m=>m.total),backgroundColor:'rgba(99,102,241,.2)',borderColor:'#6366f1',borderWidth:2,borderRadius:6},
        {label:'Delivered',data:mon.map(m=>m.delivered),backgroundColor:'rgba(16,185,129,.2)',borderColor:'#10b981',borderWidth:2,borderRadius:6}
      ]},
      options:{responsive:true,plugins:{legend:{position:'bottom'}},scales:{y:{beginAtZero:true,ticks:{stepSize:1}}}}
    });

    // Status donut
    const statLabels = Object.keys(SC);
    const statData = statLabels.map(s=>sc[s]||0);
    const statColors = ['#f59e0b','#3b82f6','#6366f1','#ec4899','#10b981','#ef4444','#6b7280'];
    if (charts.status) charts.status.destroy();
    charts.status = new Chart(document.getElementById('statusChart'),{
      type:'doughnut',
      data:{labels:statLabels.map(s=>SC[s].label),datasets:[{data:statData,backgroundColor:statColors,borderWidth:0,hoverOffset:6}]},
      options:{responsive:true,cutout:'65%',plugins:{legend:{position:'bottom',labels:{boxWidth:10,font:{size:11}}}}}
    });

    // Carrier perf
    document.getElementById('carrier-perf').innerHTML = (d.byCarrier||[]).map(c=>{
      const rate = c.count > 0 ? Math.round((c.delivered||0)/c.count*100) : 0;
      return '<div class="flex items-center gap-3">'
        +'<div class="w-20 text-sm font-semibold text-slate-600 truncate">'+c.carrier+'</div>'
        +'<div class="flex-1"><div class="progress-bar"><div class="progress-fill" style="width:'+rate+'%"></div></div></div>'
        +'<div class="text-sm font-bold text-slate-700 w-10 text-right">'+rate+'%</div>'
        +'<div class="text-xs text-slate-400 w-14 text-right">'+c.delivered+'/'+c.count+' del.</div>'
        +'</div>';
    }).join('');

    // Recent
    document.getElementById('recent-list').innerHTML = (d.recent||[]).map(s=>
      '<div class="flex items-center gap-2 p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors" onclick="showDetail('+s.id+')">'
      +'<div class="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0"><i class="fas fa-box text-blue-500 text-xs"></i></div>'
      +'<div class="flex-1 min-w-0"><div class="text-xs font-semibold text-slate-700 truncate">'+s.tracking_number+'</div>'
      +'<div class="text-xs text-slate-400 truncate">'+(s.customer_name||'Unknown')+'</div></div>'
      +sb(s.status)+'</div>'
    ).join('');

    loadNotifications();
  } catch(e) { toast('Failed to load dashboard','error'); }
}

// ═══════════════════════════════════════════════════
// SHIPMENTS
// ═══════════════════════════════════════════════════
async function loadShipments() {
  try {
    const params = { status: statusFilter === 'all' ? undefined : statusFilter, search: searchQ || undefined };
    if (filterCarrier)  params.carrier  = filterCarrier;
    if (filterPriority) params.priority = filterPriority;
    if (filterFrom)     params.from_date = filterFrom;
    if (filterTo)       params.to_date   = filterTo;
    const res = await axios.get('/api/shipments', { params });
    ships = res.data;
    renderStatusTabs();
    renderShipsTable();
    updateFilterCount();
  } catch(e) { toast('Failed to load shipments','error'); }
}

function renderStatusTabs() {
  const tabs = ['all','pending','processing','in_transit','out_for_delivery','delivered','failed','returned'];
  const labels = {all:'All',pending:'Pending',processing:'Processing',in_transit:'In Transit',
    out_for_delivery:'Out for Delivery',delivered:'Delivered',failed:'Failed',returned:'Returned'};
  document.getElementById('status-tabs').innerHTML = tabs.map(t=>
    '<button class="tab'+(statusFilter===t?' active':'')+'" onclick="setStatusTab(\''+t+'\')">'
    +(t!=='all'?'<i class="fas '+SC[t]?.icon+' mr-1 text-xs"></i>':'')+labels[t]+'</button>'
  ).join('');
}

function setStatusTab(t) { statusFilter = t; loadShipments(); }

function renderShipsTable() {
  const tbody = document.getElementById('ship-tbody');
  const empty = document.getElementById('ship-empty');
  const countEl = document.getElementById('ship-count');
  if (!ships.length) { tbody.innerHTML=''; empty.classList.remove('hidden'); countEl.textContent=''; return; }
  empty.classList.add('hidden');
  countEl.textContent = ships.length+' shipment'+(ships.length!==1?'s':'');
  tbody.innerHTML = ships.map(s=>{
    const over = isOverdue(s) ? 'bg-red-50' : '';
    return '<tr class="'+over+'" onclick="showDetail('+s.id+')">'
      +'<td onclick="event.stopPropagation()"><input type="checkbox" class="row-cb ship-cb" value="'+s.id+'" '
      +(selectedIds.has(s.id)?'checked':'')+' onclick="toggleSelect('+s.id+',this)"/></td>'
      +'<td><span class="font-mono text-xs bg-slate-100 px-2 py-1 rounded-md">'+s.tracking_number+'</span>'
      +(s.is_fragile?'<span class="fragile-tag ml-1"><i class="fas fa-wine-glass-alt"></i>Fragile</span>':'')+'</td>'
      +'<td><div class="font-medium text-slate-700 text-sm">'+(s.customer_name||'—')+'</div>'
      +'<div class="text-xs text-slate-400">'+(s.customer_company||s.customer_email||'')+'</div></td>'
      +'<td><div class="flex items-center gap-1.5 text-xs text-slate-500"><span class="truncate max-w-20">'+s.origin+'</span>'
      +'<i class="fas fa-arrow-right text-slate-300 flex-shrink-0"></i><span class="truncate max-w-20">'+s.destination+'</span></div></td>'
      +'<td class="text-sm text-slate-600 font-medium">'+s.carrier+'</td>'
      +'<td>'+pb(s.priority||'medium')+'</td>'
      +'<td>'+sb(s.status)+(isOverdue(s)?'<span class="text-xs text-red-500 block mt-0.5"><i class="fas fa-exclamation-triangle mr-1"></i>Overdue</span>':'')+'</td>'
      +'<td class="text-xs text-slate-500">'+fd(s.estimated_delivery)+'</td>'
      +'<td class="no-print" onclick="event.stopPropagation()">'
      +'<div class="flex gap-1">'
      +'<button class="btn btn-secondary text-xs px-2 py-1" title="Update Status" onclick="openStatusModal('+s.id+',\''+s.status+'\')"><i class="fas fa-edit"></i></button>'
      +'<button class="btn btn-secondary text-xs px-2 py-1" title="Edit" onclick="editShip('+s.id+')"><i class="fas fa-pen"></i></button>'
      +'<button class="btn btn-danger text-xs px-2 py-1" title="Delete" onclick="delShip('+s.id+')"><i class="fas fa-trash"></i></button>'
      +'</div></td></tr>';
  }).join('');
}

function applyFilters() {
  filterCarrier  = document.getElementById('f-carrier').value;
  filterPriority = document.getElementById('f-priority').value;
  filterFrom     = document.getElementById('f-from').value;
  filterTo       = document.getElementById('f-to').value;
  loadShipments();
}
function clearFilters() {
  filterCarrier = filterPriority = filterFrom = filterTo = '';
  document.getElementById('f-carrier').value = '';
  document.getElementById('f-priority').value = '';
  document.getElementById('f-from').value = '';
  document.getElementById('f-to').value = '';
  closeDropdown('filter-dd');
  loadShipments();
}
function updateFilterCount() {
  const c = [filterCarrier,filterPriority,filterFrom,filterTo].filter(Boolean).length;
  const el = document.getElementById('filter-count');
  if (c > 0) { el.textContent = c; el.classList.remove('hidden'); }
  else el.classList.add('hidden');
}

// ── Bulk select ────
function toggleSelect(id, cb) {
  if (cb.checked) selectedIds.add(id); else selectedIds.delete(id);
  updateBulkBar();
}
function toggleSelectAll(cb) {
  document.querySelectorAll('.ship-cb').forEach(c => {
    c.checked = cb.checked;
    const id = parseInt(c.value);
    if (cb.checked) selectedIds.add(id); else selectedIds.delete(id);
  });
  updateBulkBar();
}
function clearSelection() {
  selectedIds.clear();
  document.querySelectorAll('.ship-cb').forEach(c => c.checked = false);
  document.getElementById('select-all').checked = false;
  updateBulkBar();
}
function updateBulkBar() {
  const bar = document.getElementById('bulk-bar');
  const n = selectedIds.size;
  if (n > 0) { bar.classList.add('show'); document.getElementById('bulk-count').textContent = n+' selected'; }
  else bar.classList.remove('show');
}
function openBulkStatusModal() {
  document.getElementById('bulk-info').textContent = 'Update status for '+selectedIds.size+' shipment(s)';
  openModal('m-bulk');
}
async function submitBulkStatus() {
  const status = document.getElementById('bulk-status').value;
  try {
    await axios.post('/api/shipments/bulk/status', { ids: [...selectedIds], status });
    toast('Updated '+selectedIds.size+' shipments to '+SC[status].label);
    closeModal('m-bulk');
    clearSelection();
    loadShipments();
  } catch(e) { toast('Bulk update failed','error'); }
}
async function bulkDelete() {
  if (!confirm('Delete '+selectedIds.size+' shipment(s)? This cannot be undone.')) return;
  try {
    await axios.post('/api/shipments/bulk/delete', { ids: [...selectedIds] });
    toast('Deleted '+selectedIds.size+' shipments');
    clearSelection();
    loadShipments();
  } catch(e) { toast('Bulk delete failed','error'); }
}

// ── CRUD ────
async function openShipModal(ship=null) {
  await loadCustsData();
  const sel = document.getElementById('s-cust');
  sel.innerHTML = custs.map(c=>'<option value="'+c.id+'">'+c.name+' ('+(c.company||c.email)+')</option>').join('');
  document.getElementById('m-ship-title').textContent = ship ? 'Edit Shipment' : 'New Shipment';
  document.getElementById('s-id').value        = ship?.id || '';
  sel.value = ship?.customer_id || custs[0]?.id || '';
  document.getElementById('s-origin').value   = ship?.origin || '';
  document.getElementById('s-dest').value     = ship?.destination || '';
  document.getElementById('s-carrier').value  = ship?.carrier || '';
  document.getElementById('s-svc').value      = ship?.service_type || 'standard';
  document.getElementById('s-prio').value     = ship?.priority || 'medium';
  document.getElementById('s-weight').value   = ship?.weight || '';
  document.getElementById('s-eta').value      = ship?.estimated_delivery ? ship.estimated_delivery.split('T')[0] : '';
  document.getElementById('s-insure').value   = ship?.insurance_value || '';
  document.getElementById('s-ref').value      = ship?.reference_number || '';
  document.getElementById('s-desc').value     = ship?.description || '';
  document.getElementById('s-notes').value    = ship?.notes || '';
  document.getElementById('s-fragile').checked = !!ship?.is_fragile;
  openModal('m-shipment');
}
async function editShip(id) {
  try { const r = await axios.get('/api/shipments/'+id); openShipModal(r.data); }
  catch(e) { toast('Failed to load shipment','error'); }
}
async function submitShipment(e) {
  e.preventDefault();
  const id = document.getElementById('s-id').value;
  const data = {
    customer_id: document.getElementById('s-cust').value,
    origin:      document.getElementById('s-origin').value,
    destination: document.getElementById('s-dest').value,
    carrier:     document.getElementById('s-carrier').value,
    service_type:document.getElementById('s-svc').value,
    priority:    document.getElementById('s-prio').value,
    weight:      document.getElementById('s-weight').value || null,
    estimated_delivery: document.getElementById('s-eta').value || null,
    insurance_value: document.getElementById('s-insure').value || null,
    reference_number: document.getElementById('s-ref').value || null,
    description: document.getElementById('s-desc').value,
    notes:       document.getElementById('s-notes').value,
    is_fragile:  document.getElementById('s-fragile').checked
  };
  try {
    if (id) { await axios.put('/api/shipments/'+id, data); toast('Shipment updated'); }
    else    { await axios.post('/api/shipments', data);    toast('Shipment created'); }
    closeModal('m-shipment');
    if (page === 'shipments') loadShipments();
    if (page === 'dashboard') loadDashboard();
    loadNotifications();
  } catch(e) { toast(e.response?.data?.error||'Failed to save shipment','error'); }
}
async function delShip(id) {
  if (!confirm('Delete this shipment?')) return;
  try { await axios.delete('/api/shipments/'+id); toast('Shipment deleted'); loadShipments(); }
  catch(e) { toast('Failed to delete','error'); }
}

// ── STATUS ────
function openStatusModal(id, cur) {
  document.getElementById('st-id').value = id;
  document.getElementById('st-status').value = cur;
  document.getElementById('st-loc').value = '';
  document.getElementById('st-note').value = '';
  openModal('m-status');
}
async function submitStatus() {
  const id = document.getElementById('st-id').value;
  const status = document.getElementById('st-status').value;
  const location = document.getElementById('st-loc').value;
  const note = document.getElementById('st-note').value;
  try {
    await axios.patch('/api/shipments/'+id+'/status', { status, location, note });
    toast('Status updated to '+SC[status].label);
    closeModal('m-status');
    if (page === 'shipments') loadShipments();
    if (page === 'dashboard') loadDashboard();
    loadNotifications();
  } catch(e) { toast(e.response?.data?.error||'Failed to update','error'); }
}

// ═══════════════════════════════════════════════════
// CUSTOMERS
// ═══════════════════════════════════════════════════
async function loadCustomers() {
  await loadCustsData();
  renderCustsTable();
}
async function loadCustsData() {
  const r = await axios.get('/api/customers');
  custs = r.data;
}
function renderCustsTable() {
  const tbody = document.getElementById('cust-tbody');
  const empty = document.getElementById('cust-empty');
  const list = searchQ ? custs.filter(c =>
    c.name.toLowerCase().includes(searchQ.toLowerCase()) ||
    c.email.toLowerCase().includes(searchQ.toLowerCase()) ||
    (c.company||'').toLowerCase().includes(searchQ.toLowerCase())
  ) : custs;
  if (!list.length) { tbody.innerHTML=''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  tbody.innerHTML = list.map(c=>'<tr>'
    +'<td><div class="flex items-center gap-3">'
    +'<div class="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">'+c.name.charAt(0).toUpperCase()+'</div>'
    +'<span class="font-medium text-sm text-slate-700">'+c.name+'</span></div></td>'
    +'<td class="text-sm text-slate-600">'+c.email+'</td>'
    +'<td class="text-sm text-slate-500">'+(c.phone||'—')+'</td>'
    +'<td class="text-sm text-slate-500">'+(c.company||'—')+'</td>'
    +'<td class="text-sm text-slate-400 max-w-xs truncate">'+(c.address||'—')+'</td>'
    +'<td><span class="text-sm font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg cursor-pointer hover:bg-blue-100 transition-colors" '
    +'onclick="nav(\'shipments\');statusFilter=\'all\';searchQ=\'\'">'+(c.shipment_count||0)+'</span></td>'
    +'<td><div class="flex gap-1">'
    +'<button class="btn btn-secondary text-xs px-2 py-1" onclick="editCust('+c.id+')"><i class="fas fa-pen"></i></button>'
    +'<button class="btn btn-danger text-xs px-2 py-1" onclick="delCust('+c.id+')"><i class="fas fa-trash"></i></button>'
    +'</div></td></tr>'
  ).join('');
}
function openCustModal(c=null) {
  document.getElementById('m-cust-title').textContent = c ? 'Edit Customer' : 'New Customer';
  document.getElementById('c-id').value      = c?.id || '';
  document.getElementById('c-name').value    = c?.name || '';
  document.getElementById('c-email').value   = c?.email || '';
  document.getElementById('c-phone').value   = c?.phone || '';
  document.getElementById('c-company').value = c?.company || '';
  document.getElementById('c-addr').value    = c?.address || '';
  openModal('m-customer');
}
async function editCust(id) {
  try { const r = await axios.get('/api/customers/'+id); openCustModal(r.data); }
  catch(e) { toast('Failed to load customer','error'); }
}
async function submitCustomer(e) {
  e.preventDefault();
  const id = document.getElementById('c-id').value;
  const data = {
    name:    document.getElementById('c-name').value,
    email:   document.getElementById('c-email').value,
    phone:   document.getElementById('c-phone').value,
    company: document.getElementById('c-company').value,
    address: document.getElementById('c-addr').value
  };
  try {
    if (id) { await axios.put('/api/customers/'+id, data); toast('Customer updated'); }
    else    { await axios.post('/api/customers', data);    toast('Customer created'); }
    closeModal('m-customer');
    loadCustomers();
  } catch(e) { toast(e.response?.data?.error||'Failed to save customer','error'); }
}
async function delCust(id) {
  if (!confirm('Delete this customer? All associated shipments will also be removed.')) return;
  try { await axios.delete('/api/customers/'+id); toast('Customer deleted'); loadCustomers(); }
  catch(e) { toast('Failed to delete','error'); }
}

// ═══════════════════════════════════════════════════
// ANALYTICS
// ═══════════════════════════════════════════════════
async function loadAnalytics() {
  try {
    const [aRes, sRes, cRes] = await Promise.all([
      axios.get('/api/shipments/analytics'),
      axios.get('/api/shipments/stats/summary'),
      axios.get('/api/customers')
    ]);
    const a = aRes.data, s = sRes.data;

    // Carrier delivery rate bar chart
    if (charts.carrier) charts.carrier.destroy();
    charts.carrier = new Chart(document.getElementById('carrierChart'),{
      type:'bar',
      data:{
        labels: a.byCarrier.map(c=>c.carrier),
        datasets:[{
          label:'Delivery Rate %',
          data: a.byCarrier.map(c=>c.rate||0),
          backgroundColor: a.byCarrier.map((_,i)=>['#6366f1','#3b82f6','#ec4899','#10b981','#f59e0b','#ef4444'][i%6]),
          borderRadius:8, borderSkipped:false
        }]
      },
      options:{responsive:true,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,max:100,ticks:{callback:v=>v+'%'}}}}
    });

    // Service type donut
    if (charts.service) charts.service.destroy();
    const svcColors = ['#3b82f6','#f59e0b','#ec4899','#10b981'];
    charts.service = new Chart(document.getElementById('serviceChart'),{
      type:'doughnut',
      data:{
        labels: a.byService.map(s=>s.service_type.charAt(0).toUpperCase()+s.service_type.slice(1)),
        datasets:[{data: a.byService.map(x=>x.count), backgroundColor:svcColors, borderWidth:0, hoverOffset:6}]
      },
      options:{responsive:true,cutout:'60%',plugins:{legend:{position:'bottom',labels:{boxWidth:10,font:{size:11}}}}}
    });

    // Monthly trend line
    if (charts.trend) charts.trend.destroy();
    charts.trend = new Chart(document.getElementById('trendChart'),{
      type:'line',
      data:{
        labels: a.monthly.map(m=>{ const [y,mo]=m.month.split('-'); return new Date(y,mo-1).toLocaleDateString('en-US',{month:'short',year:'2-digit'}); }),
        datasets:[
          {label:'Total',data:a.monthly.map(m=>m.total),borderColor:'#6366f1',backgroundColor:'rgba(99,102,241,.08)',fill:true,tension:.4,pointRadius:4},
          {label:'Delivered',data:a.monthly.map(m=>m.delivered),borderColor:'#10b981',backgroundColor:'rgba(16,185,129,.08)',fill:true,tension:.4,pointRadius:4}
        ]
      },
      options:{responsive:true,plugins:{legend:{position:'bottom'}},scales:{y:{beginAtZero:true,ticks:{stepSize:1}}}}
    });

    // KPIs
    const sc = {};
    (s.byStatus||[]).forEach(r => sc[r.status] = r.count);
    document.getElementById('analytics-kpis').innerHTML = [
      { l:'Overall Delivery Rate', v:(s.deliveryRate||0)+'%',        i:'fa-chart-pie',       g:'from-green-400 to-emerald-600' },
      { l:'Avg. Delivery Time',    v:(a.avgDeliveryDays||'N/A')+(a.avgDeliveryDays?' days':''), i:'fa-clock', g:'from-blue-400 to-indigo-600' },
      { l:'Total Customers',       v:cRes.data.length,               i:'fa-users',            g:'from-purple-400 to-fuchsia-600' },
      { l:'Failed Shipments',      v:sc.failed||0,                   i:'fa-times-circle',     g:'from-red-400 to-rose-600' }
    ].map(k=>'<div class="stat-card flex items-center gap-4">'
      +'<div class="w-12 h-12 rounded-2xl bg-gradient-to-br '+k.g+' flex items-center justify-center flex-shrink-0 shadow-sm">'
      +'<i class="fas '+k.i+' text-white text-lg"></i></div>'
      +'<div><div class="text-2xl font-bold text-slate-800">'+k.v+'</div>'
      +'<div class="text-sm font-semibold text-slate-600">'+k.l+'</div></div></div>'
    ).join('');
  } catch(e) { toast('Failed to load analytics','error'); }
}

// ═══════════════════════════════════════════════════
// TRACK
// ═══════════════════════════════════════════════════
async function trackShipment() {
  const trk = document.getElementById('track-input').value.trim();
  if (!trk) return;
  document.getElementById('track-result').classList.add('hidden');
  document.getElementById('track-not-found').classList.add('hidden');
  try {
    const r = await axios.get('/api/shipments/'+trk);
    const s = r.data;
    const steps = ['pending','processing','in_transit','out_for_delivery','delivered'];
    const ci = steps.indexOf(s.status);
    const isFailed = ['failed','returned'].includes(s.status);

    const prog = steps.map((st,i)=>{
      const done = !isFailed && i <= ci;
      const cur  = i === ci && !isFailed;
      const cfg  = SC[st];
      return '<div class="flex flex-col items-center flex-1 min-w-0">'
        +'<div class="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all '
        +(done?'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md':'bg-slate-100 text-slate-400')
        +(cur?' ring-4 ring-blue-200':'')+'">'
        +'<i class="fas '+cfg.icon+'"></i></div>'
        +'<div class="text-xs text-center mt-1.5 leading-tight '+(done?'text-slate-700 font-semibold':'text-slate-400')+'">'+cfg.label+'</div>'
        +'</div>'
        +(i<steps.length-1?'<div class="flex-1 h-0.5 mt-5 mb-7 '+(i<ci&&done?'bg-gradient-to-r from-blue-400 to-indigo-500':'bg-slate-200')+'"></div>':'');
    }).join('');

    const evts = (s.events||[]).slice().reverse();
    const timeline = evts.map(ev=>{
      const cfg = SC[ev.status]||{icon:'fa-circle'};
      return '<div class="flex gap-3 py-2">'
        +'<div class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">'
        +'<i class="fas '+cfg.icon+' text-slate-500 text-xs"></i></div>'
        +'<div class="flex-1"><div class="flex justify-between items-start">'
        +'<span class="text-sm font-medium text-slate-700">'+ev.description+'</span>'
        +'<span class="text-xs text-slate-400 ml-3 whitespace-nowrap">'+fd(ev.timestamp)+'</span></div>'
        +(ev.location?'<div class="text-xs text-slate-400 mt-0.5"><i class="fas fa-map-marker-alt mr-1 text-blue-400"></i>'+ev.location+'</div>':'')
        +'</div></div>';
    }).join('<div class="w-0.5 h-3 bg-slate-100 ml-4"></div>');

    document.getElementById('track-result').innerHTML = '<div class="card">'
      +'<div class="flex items-start justify-between mb-4 flex-wrap gap-3">'
      +'<div><div class="font-mono text-xl font-bold text-slate-800">'+s.tracking_number+'</div>'
      +'<div class="text-sm text-slate-500 mt-0.5">'+s.origin+' → '+s.destination+'</div></div>'
      +sb(s.status)+pb(s.priority||'medium')+'</div>'
      +'<div class="grid grid-cols-3 gap-4 mb-6 p-4 bg-slate-50 rounded-xl text-sm">'
      +'<div><div class="text-slate-400 text-xs mb-1">Customer</div><div class="font-semibold">'+(s.customer_name||'—')+'</div></div>'
      +'<div><div class="text-slate-400 text-xs mb-1">Carrier</div><div class="font-semibold">'+s.carrier+'</div></div>'
      +'<div><div class="text-slate-400 text-xs mb-1">Est. Delivery</div><div class="font-semibold">'+fd(s.estimated_delivery)+'</div></div>'
      +'</div>'
      +'<div class="flex items-center px-2 mb-8">'+prog+'</div>'
      +'<div><h4 class="font-semibold text-slate-700 mb-3 flex items-center gap-2"><i class="fas fa-history text-blue-400"></i>Tracking History</h4>'
      +'<div class="space-y-1">'+(timeline||'<p class="text-slate-400 text-sm">No events yet</p>')+'</div></div></div>';
    document.getElementById('track-result').classList.remove('hidden');
  } catch(e) { document.getElementById('track-not-found').classList.remove('hidden'); }
}
document.getElementById('track-input').addEventListener('keydown', e => { if(e.key==='Enter') trackShipment(); });

// ═══════════════════════════════════════════════════
// DETAIL
// ═══════════════════════════════════════════════════
async function showDetail(id) {
  try {
    const r = await axios.get('/api/shipments/'+id);
    const s = r.data;
    const evts = s.events||[];

    const dotCls = {
      'b-pending':'bg-yellow-100 text-yellow-600','b-processing':'bg-blue-100 text-blue-600',
      'b-in_transit':'bg-indigo-100 text-indigo-600','b-out_for_delivery':'bg-pink-100 text-pink-600',
      'b-delivered':'bg-green-100 text-green-600','b-failed':'bg-red-100 text-red-600','b-returned':'bg-gray-100 text-gray-600'
    };
    const tl = evts.map((ev,i)=>{
      const cfg = SC[ev.status]||{icon:'fa-circle',cls:''};
      const isLast = i===evts.length-1;
      return '<div class="tl-item"><div class="tl-dot '+(dotCls[cfg.cls]||'bg-slate-100 text-slate-500')+(isLast?' ring-2 ring-offset-2 ring-blue-400':'')+'">'
        +'<i class="fas '+cfg.icon+'"></i></div>'
        +'<div class="flex-1 pb-2"><div class="flex items-center justify-between">'
        +'<span class="font-medium text-sm">'+ev.description+'</span>'
        +'<span class="text-xs text-slate-400 ml-2 whitespace-nowrap">'+fd(ev.timestamp)+'</span></div>'
        +(ev.location?'<div class="text-xs text-slate-500 mt-0.5"><i class="fas fa-map-marker-alt mr-1 text-blue-400"></i>'+ev.location+'</div>':'')
        +'</div></div>';
    }).join('');

    document.getElementById('detail-body').innerHTML =
      '<div class="grid grid-cols-2 gap-6 mb-5">'
      +'<div><div class="flex flex-wrap items-center gap-2 mb-4">'+sb(s.status)+pb(s.priority||'medium')
      +(s.is_fragile?'<span class="fragile-tag"><i class="fas fa-wine-glass-alt"></i>Fragile</span>':'')+'</div>'
      +'<div class="space-y-1.5 text-sm">'
      +row('Customer', s.customer_name||'—')
      +row('Company',  s.customer_company||'—')
      +row('Email',    s.customer_email||'—')
      +row('Phone',    s.customer_phone||'—')
      +row('Address',  s.customer_address||'—')
      +'</div></div>'
      +'<div class="space-y-1.5 text-sm">'
      +row('Tracking #', '<span class="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded">'+s.tracking_number+'</span>')
      +row('Reference',  s.reference_number||'—')
      +row('From',       s.origin)
      +row('To',         s.destination)
      +row('Carrier',    s.carrier)
      +row('Service',    s.service_type)
      +row('Weight',     s.weight ? s.weight+' kg' : '—')
      +row('Insurance',  s.insurance_value ? '$'+s.insurance_value : '—')
      +row('Est. Delivery', fd(s.estimated_delivery))
      +(s.actual_delivery ? row('Delivered','<span class="text-green-600 font-semibold">'+fd(s.actual_delivery)+'</span>') : '')
      +(s.description ? row('Description', s.description) : '')
      +'</div></div>'
      +(s.notes?'<div class="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-5 text-sm text-amber-800"><i class="fas fa-sticky-note mr-2"></i>'+s.notes+'</div>':'')
      +'<div><h4 class="font-semibold text-slate-700 mb-3 flex items-center gap-2"><i class="fas fa-history text-blue-500"></i>Tracking Timeline</h4>'
      +(tl||'<p class="text-slate-400 text-sm">No events yet</p>')+'</div>'
      +'<div class="flex justify-end gap-2 mt-5 pt-4 border-t flex-wrap">'
      +'<button class="btn btn-secondary text-sm" onclick="printLabel('+s.id+')"><i class="fas fa-print"></i> Print Label</button>'
      +'<button class="btn btn-secondary text-sm" onclick="closeModal(\'m-detail\');editShip('+s.id+')"><i class="fas fa-pen"></i> Edit</button>'
      +'<button class="btn btn-secondary text-sm" onclick="closeModal(\'m-detail\')">Close</button>'
      +'<button class="btn btn-primary text-sm" onclick="closeModal(\'m-detail\');openStatusModal('+s.id+',\''+s.status+'\')"><i class="fas fa-edit"></i> Update Status</button>'
      +'</div>';

    openModal('m-detail');
  } catch(e) { toast('Failed to load details','error'); }
}
function row(l,v) {
  return '<div class="flex gap-2"><span class="text-slate-400 w-24 flex-shrink-0">'+l+':</span><span class="text-slate-700">'+v+'</span></div>';
}

// ═══════════════════════════════════════════════════
// PRINT LABEL
// ═══════════════════════════════════════════════════
async function printLabel(id) {
  try {
    const r = await axios.get('/api/shipments/'+id);
    const s = r.data;
    const pl = document.getElementById('print-label');
    pl.innerHTML = '<div style="border:2px solid #000;padding:20px;max-width:500px;font-family:monospace">'
      +'<div style="text-align:center;font-size:22px;font-weight:bold;margin-bottom:10px;border-bottom:2px solid #000;padding-bottom:8px">📦 SHIPPING LABEL</div>'
      +'<div style="font-size:28px;font-weight:bold;text-align:center;letter-spacing:3px;padding:12px 0;background:#f5f5f5;border:1px dashed #999;margin:10px 0">'+s.tracking_number+'</div>'
      +'<table style="width:100%;font-size:13px;margin:10px 0"><tr>'
      +'<td style="width:50%;padding:4px 0"><strong>FROM:</strong><br>'+s.origin+'</td>'
      +'<td style="padding:4px 0"><strong>TO:</strong><br>'+s.destination+'</td></tr></table>'
      +'<table style="width:100%;font-size:13px"><tr>'
      +'<td style="padding:3px 0"><strong>Customer:</strong> '+(s.customer_name||'—')+'</td>'
      +'<td style="padding:3px 0"><strong>Carrier:</strong> '+s.carrier+'</td></tr><tr>'
      +'<td style="padding:3px 0"><strong>Service:</strong> '+s.service_type+'</td>'
      +'<td style="padding:3px 0"><strong>Priority:</strong> <span style="text-transform:uppercase;font-weight:bold">'+(s.priority||'medium')+'</span></td></tr><tr>'
      +(s.weight?'<td style="padding:3px 0"><strong>Weight:</strong> '+s.weight+' kg</td>':'<td></td>')
      +(s.is_fragile?'<td style="padding:3px 0;color:red"><strong>⚠️ FRAGILE</strong></td>':'<td></td>')+'</tr></table>'
      +(s.description?'<div style="margin-top:6px;font-size:12px"><strong>Contents:</strong> '+s.description+'</div>':'')
      +'<div style="margin-top:12px;font-size:11px;text-align:center;color:#666;border-top:1px solid #ccc;padding-top:6px">'
      +'Printed '+(new Date().toLocaleString())+' · ShipTrack CRM</div></div>';
    closeModal('m-detail');
    setTimeout(() => window.print(), 100);
  } catch(e) { toast('Failed to load shipment for print','error'); }
}

// ═══════════════════════════════════════════════════
// NOTIFICATIONS
// ═══════════════════════════════════════════════════
async function loadNotifications() {
  try {
    const r = await axios.get('/api/shipments/notifications/all');
    const notifs = r.data;
    const unread = notifs.filter(n=>!n.is_read).length;
    const badge = document.getElementById('notif-badge');
    if (unread > 0) { badge.textContent = unread > 9 ? '9+' : unread; badge.classList.remove('hidden'); }
    else badge.classList.add('hidden');

    const types = {success:'bg-green-100 text-green-700',error:'bg-red-100 text-red-700',info:'bg-blue-100 text-blue-700',warning:'bg-yellow-100 text-yellow-700'};
    const icons = {success:'check-circle',error:'times-circle',info:'info-circle',warning:'exclamation-triangle'};
    document.getElementById('notif-list').innerHTML = notifs.length === 0
      ? '<p class="text-sm text-slate-400 text-center py-6">No notifications</p>'
      : notifs.map(n=>'<div class="flex gap-3 p-3 rounded-lg hover:bg-slate-50 cursor-pointer '+(n.is_read?'opacity-60':'')+'" onclick="readNotif('+n.id+')">'
          +'<div class="w-8 h-8 rounded-full '+types[n.type]+' flex items-center justify-center flex-shrink-0">'
          +'<i class="fas fa-'+icons[n.type]+' text-xs"></i></div>'
          +'<div class="flex-1 min-w-0"><div class="text-sm font-semibold text-slate-700 flex items-center gap-2">'+n.title
          +(n.is_read?'':'<span class="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0"></span>')+'</div>'
          +'<div class="text-xs text-slate-400 mt-0.5 truncate">'+n.message+'</div>'
          +'<div class="text-xs text-slate-300 mt-0.5">'+fd(n.created_at)+'</div>'
          +'</div></div>'
      ).join('');
  } catch(e) {}
}
async function readNotif(id) {
  await axios.patch('/api/shipments/notifications/read', { ids: [id] });
  loadNotifications();
}
async function markAllRead() {
  await axios.patch('/api/shipments/notifications/read', {});
  loadNotifications();
}
function toggleNotifPanel() {
  notifOpen = !notifOpen;
  const p = document.getElementById('notif-panel');
  if (notifOpen) { p.classList.add('open'); loadNotifications(); }
  else p.classList.remove('open');
}

// ═══════════════════════════════════════════════════
// EXPORT CSV
// ═══════════════════════════════════════════════════
async function exportCSV(type) {
  try {
    let rows, headers, data;
    if (type === 'shipments') {
      const r = await axios.get('/api/shipments');
      headers = ['ID','Tracking #','Reference','Customer','Company','Origin','Destination','Carrier','Service','Priority','Status','Weight','Insurance','Est. Delivery','Actual Delivery','Description','Notes','Fragile','Created'];
      data = r.data.map(s=>[s.id,s.tracking_number,s.reference_number||'',s.customer_name||'',s.customer_company||'',s.origin,s.destination,s.carrier,s.service_type,s.priority||'medium',s.status,s.weight||'',s.insurance_value||'',s.estimated_delivery||'',s.actual_delivery||'',s.description||'',s.notes||'',s.is_fragile?'Yes':'No',s.created_at]);
    } else {
      const r = await axios.get('/api/customers');
      headers = ['ID','Name','Email','Phone','Company','Address','Shipments','Created'];
      data = r.data.map(c=>[c.id,c.name,c.email,c.phone||'',c.company||'',c.address||'',c.shipment_count||0,c.created_at]);
    }
    const csv = [headers, ...data].map(r=>r.map(v=>{
      const s = String(v||'').replace(/"/g,'""');
      return s.includes(',')||s.includes('"')||s.includes('\n') ? '"'+s+'"' : s;
    }).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = 'data:text/csv;charset=utf-8,'+encodeURIComponent(csv);
    a.download = type+'_'+new Date().toISOString().split('T')[0]+'.csv';
    a.click();
    toast('Exported '+type+' CSV');
  } catch(e) { toast('Export failed','error'); }
}

// ═══════════════════════════════════════════════════
// SEARCH
// ═══════════════════════════════════════════════════
function onSearch(v) {
  searchQ = v;
  if (page === 'shipments') loadShipments();
  else if (page === 'customers') renderCustsTable();
}

// ═══════════════════════════════════════════════════
// HELP
// ═══════════════════════════════════════════════════
function scrollToSection(id) {
  document.getElementById(id)?.scrollIntoView({ behavior:'smooth', block:'start' });
}

// ═══════════════════════════════════════════════════
// KEYBOARD SHORTCUTS
// ═══════════════════════════════════════════════════
let gBuffer = '';
document.addEventListener('keydown', e => {
  const tag = document.activeElement.tagName.toLowerCase();
  if (['input','select','textarea'].includes(tag)) return;
  if (e.key === '/') { e.preventDefault(); document.getElementById('gsearch').focus(); return; }
  if (e.key === 'Escape') {
    document.querySelectorAll('.overlay.open').forEach(m=>m.classList.remove('open'));
    closeAllDropdowns();
    return;
  }
  if (e.key === 'n' || e.key === 'N') { onAddClick(); return; }
  gBuffer += e.key.toLowerCase();
  setTimeout(() => gBuffer = '', 800);
  if (gBuffer === 'gd') nav('dashboard');
  else if (gBuffer === 'gs') nav('shipments');
  else if (gBuffer === 'gc') nav('customers');
  else if (gBuffer === 'ga') nav('analytics');
  else if (gBuffer === 'gh') nav('help');
});

// ═══════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════
loadDashboard();
loadNotifications();
</script>
</body>
</html>`

export default app
