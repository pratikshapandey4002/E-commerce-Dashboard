import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, AreaChart, Area,
  PieChart, Pie, Cell, BarChart, Bar, Legend
} from 'recharts';
import { 
  TrendingUp, Users, ShoppingBag, DollarSign, Activity, Package, Star, ArrowUpRight, Search, Menu
} from 'lucide-react';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const API_BASE = rawApiUrl.endsWith('/api') 
  ? rawApiUrl 
  : `${rawApiUrl.replace(/\/$/, '')}/api`;
const COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316', 
  '#eab308', '#84cc16', '#22c55e', '#14b8a6', '#0ea5e9',
  '#3b82f6', '#a855f7', '#d946ef', '#fb7185', '#fb923c',
  '#fcd34d', '#bef264', '#86efac', '#5eead4', '#7dd3fc'
];

const StatCard = ({ title, value, icon: Icon, trend }) => (
  <div className="bg-slate-800/50 backdrop-blur-xl border border-slate-700/50 p-6 rounded-2xl hover:bg-slate-800/80 transition-all cursor-pointer group">
    <div className="flex justify-between items-start">
      <div>
        <p className="text-sm font-medium text-slate-400 group-hover:text-slate-300 transition-colors">{title}</p>
        <h3 className="text-3xl font-bold mt-2 text-white tracking-tight">{value}</h3>
      </div>
      <div className="p-3 bg-indigo-500/10 rounded-xl group-hover:bg-indigo-500/20 transition-colors">
        <Icon className="w-6 h-6 text-indigo-400" />
      </div>
    </div>
    {trend && (
      <div className="mt-4 flex items-center text-sm">
        <ArrowUpRight className="w-4 h-4 text-emerald-400 mr-1" />
        <span className="text-emerald-400 font-medium">{trend}%</span>
        <span className="text-slate-500 ml-2">vs last month</span>
      </div>
    )}
  </div>
);

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [data, setData] = useState({
    summary: null,
    salesTrend: [],
    topProducts: [],
    categoryRevenue: [],
    topCustomers: []
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [summary, trend, products, categories, customers] = await Promise.all([
          axios.get(`${API_BASE}/revenue-summary`).catch(() => ({ data: { total_revenue: 0, total_orders: 0, average_order_value: 0 }})),
          axios.get(`${API_BASE}/sales-trend`).catch(() => ({ data: [] })),
          axios.get(`${API_BASE}/top-products`).catch(() => ({ data: [] })),
          axios.get(`${API_BASE}/category-revenue`).catch(() => ({ data: [] })),
          axios.get(`${API_BASE}/top-customers`).catch(() => ({ data: [] }))
        ]);

        setData({
          summary: {
            ...summary.data,
            total_revenue: parseFloat(summary.data?.total_revenue) || 0,
            total_orders: parseInt(summary.data?.total_orders) || 0,
            average_order_value: parseFloat(summary.data?.average_order_value) || 0
          },
          salesTrend: trend.data.map(d => ({ ...d, total_revenue: parseFloat(d.total_revenue) || 0 })),
          topProducts: products.data.map(p => ({ ...p, total_revenue: parseFloat(p.total_revenue) || 0, total_sold: parseInt(p.total_sold) || 0 })),
          categoryRevenue: categories.data.map(c => ({ ...c, value: parseFloat(c.value) || 0 })),
          topCustomers: customers.data.map(c => ({ ...c, total_spent: parseFloat(c.total_spent) || 0, total_orders: parseInt(c.total_orders) || 0 }))
        });
      } catch (error) {
        console.error("Error fetching dashboard data", error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="relative">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-500/30 border-t-indigo-500 animate-spin"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <Activity className="w-5 h-5 text-indigo-500 opacity-50" />
          </div>
        </div>
      </div>
    );
  }

  const { summary, salesTrend, topProducts, categoryRevenue, topCustomers } = data;

  const formatCurrency = (val) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val || 0);

  const handleDownload = () => {
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(data, null, 2))}`;
    const link = document.createElement("a");
    link.href = jsonString;
    link.download = "ecommerce_analytics_report.json";
    link.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard Overview</h1>
          <p className="text-slate-400 text-sm mt-1">Real-time metrics and financial insights.</p>
        </div>
        <div className="flex space-x-3">
          <button onClick={handleDownload} className="px-4 py-2 bg-slate-800 border border-slate-700 hover:bg-slate-700 text-white rounded-lg text-sm font-medium transition-colors shadow-sm focus:ring-2 focus:ring-indigo-500/50 outline-none">
            Download Report
          </button>
          <button onClick={() => setShowAnalysis(true)} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors shadow-lg shadow-indigo-500/25 flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            Analyze
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Total Revenue" 
          value={formatCurrency(summary?.total_revenue)} 
          icon={DollarSign} 
          trend="12.5" 
        />
        <StatCard 
          title="Total Orders" 
          value={(summary?.total_orders || 0).toLocaleString()} 
          icon={ShoppingBag} 
          trend="8.1" 
        />
        <StatCard 
          title="Average Order Value" 
          value={formatCurrency(summary?.average_order_value)} 
          icon={Activity} 
          trend="3.2" 
        />
        <StatCard 
          title="Top Customer Spend" 
          value={formatCurrency(topCustomers[0]?.total_spent)} 
          icon={Users} 
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Chart */}
        <div className="lg:col-span-2 bg-slate-800/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-6 shadow-xl shadow-black/10">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-white">Revenue Trend (30 Days)</h2>
            <select className="bg-slate-900 border border-slate-700 text-slate-300 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block px-3 py-1.5 focus:outline-none">
              <option>Last 30 Days</option>
              <option>This Year</option>
            </select>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesTrend}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis dataKey="order_date" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} 
                       tickFormatter={(str) => new Date(str).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(val) => `$${val / 1000}k`} />
                <RechartsTooltip 
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '0.5rem', color: '#f8fafc' }}
                  itemStyle={{ color: '#818cf8' }}
                />
                <Area type="monotone" dataKey="total_revenue" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Chart */}
        <div className="bg-slate-800/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-6 shadow-xl shadow-black/10 flex flex-col">
          <h2 className="text-lg font-semibold text-white mb-6">Revenue by Category</h2>
          <div className="flex-1 flex justify-center items-center">
            <ResponsiveContainer width="100%" height="100%" minHeight={250}>
              <PieChart>
                <Pie
                  data={categoryRevenue}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                  stroke="none"
                >
                  {categoryRevenue.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip 
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '0.5rem', color: '#f8fafc' }}
                  formatter={(value) => formatCurrency(value)}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {categoryRevenue.slice(0, 4).map((cat, i) => (
               <div key={i} className="flex items-center text-xs text-slate-400">
                 <span className="w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: COLORS[i % COLORS.length]}}></span>
                 <span className="truncate">{cat.name}</span>
               </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tables Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-8">
        {/* Top Products */}
        <div className="bg-slate-800/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-6 shadow-xl shadow-black/10 overflow-hidden">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Package className="w-5 h-5 text-indigo-400" />
              Top Products
            </h2>
            <button className="text-sm text-indigo-400 hover:text-indigo-300 transition-colors">View All</button>
          </div>
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="text-slate-400 bg-slate-900/50">
                <tr>
                  <th className="px-4 py-3 font-medium rounded-tl-lg rounded-bl-lg">Product</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium text-right rounded-tr-lg rounded-br-lg">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {topProducts.slice(0, 5).map((p, i) => (
                  <tr key={i} className="hover:bg-slate-700/20 transition-colors">
                    <td className="px-4 py-3 text-white font-medium">{p.product_name}</td>
                    <td className="px-4 py-3 text-slate-400">{p.category_name}</td>
                    <td className="px-4 py-3 text-emerald-400 font-medium text-right">{formatCurrency(p.total_revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Customers */}
        <div className="bg-slate-800/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-6 shadow-xl shadow-black/10 overflow-hidden">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-400" />
              Top Customers
            </h2>
          </div>
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="text-slate-400 bg-slate-900/50">
                <tr>
                  <th className="px-4 py-3 font-medium rounded-tl-lg rounded-bl-lg">Customer</th>
                  <th className="px-4 py-3 font-medium">Orders</th>
                  <th className="px-4 py-3 font-medium text-right">Spend</th>
                  <th className="px-4 py-3 font-medium text-center rounded-tr-lg rounded-br-lg">Rank</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {topCustomers.slice(0, 5).map((c, i) => (
                  <tr key={i} className="hover:bg-slate-700/20 transition-colors">
                    <td className="px-4 py-3 text-white font-medium flex items-center gap-3">
                      <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-purple-500 to-pink-500 flex items-center justify-center text-[10px] font-bold">
                        {c.first_name[0]}{c.last_name[0]}
                      </div>
                      {c.first_name} {c.last_name}
                    </td>
                    <td className="px-4 py-3 text-slate-400">{c.total_orders}</td>
                    <td className="px-4 py-3 text-emerald-400 font-medium text-right">{formatCurrency(c.total_spent)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-700 text-xs font-medium text-slate-300">
                        #{c.spend_rank}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showAnalysis && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 max-w-lg w-full shadow-2xl relative">
            <button 
              onClick={() => setShowAnalysis(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
            >
              ✕
            </button>
            <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
              <TrendingUp className="w-6 h-6 text-indigo-400" />
              Automated AI Analysis
            </h2>
            <div className="space-y-4 text-slate-300 text-sm">
              <p>
                <strong className="text-white">Revenue Highlights:</strong> Current total revenue 
                stands at {formatCurrency(summary?.total_revenue)}. The average order value of {formatCurrency(summary?.average_order_value)} indicates strong purchasing power.
              </p>
              <p>
                <strong className="text-white">Top Performance:</strong> "{topProducts[0]?.product_name}" is your highest grossing product, driving {formatCurrency(topProducts[0]?.total_revenue)}.
                The {categoryRevenue[0]?.name} category is leading total sales.
              </p>
              <p>
                <strong className="text-white">Customer Insight:</strong> Your top customer, {topCustomers[0]?.first_name} {topCustomers[0]?.last_name}, has placed {topCustomers[0]?.total_orders} orders worth {formatCurrency(topCustomers[0]?.total_spent)}. Consider introducing a loyalty reward!
              </p>
            </div>
            <div className="mt-8 flex justify-end">
              <button 
                onClick={() => setShowAnalysis(false)}
                className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors shadow-lg shadow-indigo-500/25"
              >
                Close Insights
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
