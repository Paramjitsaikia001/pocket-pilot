import React, { useEffect, useState, useMemo } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, orderBy, onSnapshot, Timestamp, deleteDoc, doc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { Transaction } from '../types';
import { Navbar } from '../components/Navbar';
import { TransactionForm } from '../components/TransactionForm';
import { getSpendingAdvice } from '../services/geminiService';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrorHandler';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend 
} from 'recharts';
import { 
  Plus, TrendingUp, TrendingDown, Wallet, 
  ArrowUpRight, ArrowDownLeft, Sparkles, Filter, 
  ChevronRight, Calendar, Search, Trash2, X, ReceiptText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import ReactMarkdown from 'react-markdown';

const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

const RANDOM_ADVICE = [
  "Track every expense to understand your spending habits.",
  "Aim to save at least 20% of your monthly income.",
  "Reduce unnecessary subscription and entertainment expenses.",
  "Building an emergency fund improves financial security.",
  "Review your monthly expenses regularly to identify overspending.",
  "Prioritize needs over wants for better financial stability.",
  "Consistent saving habits lead to long-term financial growth.",
  "Creating category-wise budgets can improve spending control.",
  "Avoid impulse purchases by planning expenses in advance.",
  "Small daily savings can create significant long-term benefits."
];
export const Dashboard: React.FC = () => {
  const { user, profile } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterType, setFilterType] = useState<'All' | 'income' | 'expense'>('All');
  const [randomAdvice, setRandomAdvice] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    const path = 'transactions';
    const q = query(
      collection(db, path),
      where('userId', '==', user.uid),
      orderBy('date', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Transaction[];
      setTransactions(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(()=>{
    setRandomAdvice(RANDOM_ADVICE[Math.floor(Math.random()*RANDOM_ADVICE.length)])
  },[])
  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      const matchesSearch = t.title.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = filterCategory === 'All' || t.category === filterCategory;
      const matchesType = filterType === 'All' || t.type === filterType;
      return matchesSearch && matchesCategory && matchesType;
    });
  }, [transactions, searchQuery, filterCategory, filterType]);

  const stats = useMemo(() => {
    const income = transactions
      .filter(t => t.type === 'income')
      .reduce((acc, t) => acc + t.amount, 0);
    const expenses = transactions
      .filter(t => t.type === 'expense')
      .reduce((acc, t) => acc + t.amount, 0);
    return { income, expenses, balance: income - expenses };
  }, [transactions]);

  const categoryData = useMemo(() => {
    const categories: Record<string, number> = {};
    transactions
      .filter(t => t.type === 'expense')
      .forEach(t => {
        categories[t.category] = (categories[t.category] || 0) + t.amount;
      });
    return Object.entries(categories).map(([name, value]) => ({ name, value }));
  }, [transactions]);

  const monthlyTrend = useMemo(() => {
    const months: Record<string, { income: number, expense: number }> = {};
    transactions.forEach(t => {
      const month = format(t.date.toDate(), 'MMM');
      if (!months[month]) months[month] = { income: 0, expense: 0 };
      if (t.type === 'income') months[month].income += t.amount;
      else months[month].expense += t.amount;
    });
    return Object.entries(months)
      .map(([name, data]) => ({ name, ...data }))
      .reverse()
      .slice(-6);
  }, [transactions]);

  const handleGetAiAdvice = async () => {
    if (transactions.length === 0) return;
    setIsAiLoading(true);
    const advice = await getSpendingAdvice(transactions, profile?.name || 'User');
    setAiAdvice(advice);
    setIsAiLoading(false);
  };

  const handleDeleteTransaction = async (id: string) => {
    if (!confirm('Are you sure you want to delete this transaction?')) return;
    const path = `transactions/${id}`;
    try {
      await deleteDoc(doc(db, 'transactions', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pt-20 pb-12 px-4 md:px-8">
      <Navbar />
      <AnimatePresence>
        {showForm && (
          <TransactionForm 
            onSuccess={() => setShowForm(false)} 
            onClose={() => setShowForm(false)} 
          />
        )}
        {showReport && (
          <ReportModal 
            transactions={transactions} 
            stats={stats} 
            onClose={() => setShowReport(false)} 
          />
        )}
      </AnimatePresence>

      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Financial Dashboard</h1>
            <p className="text-gray-500">Welcome back, {profile?.name || 'User'}</p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center justify-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100"
          >
            <Plus size={20} /> Add Transaction
          </button>
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard 
            title="Total Balance" 
            amount={stats.balance} 
            icon={<Wallet className="text-blue-600" />} 
            color="bg-blue-50" 
          />
          <StatCard 
            title="Total Income" 
            amount={stats.income} 
            icon={<ArrowUpRight className="text-green-600" />} 
            color="bg-green-50" 
          />
          <StatCard 
            title="Total Expenses" 
            amount={stats.expenses} 
            icon={<ArrowDownLeft className="text-red-600" />} 
            color="bg-red-50" 
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Charts Area */}
          <div className="lg:col-span-2 space-y-8">
            {/* Trend Chart */}
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-gray-800 flex items-center gap-2">
                  <TrendingUp size={20} className="text-blue-500" />
                  Monthly Trend
                </h3>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                    <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Bar dataKey="income" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expense" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* AI Advice Card */}
            <div className="bg-gradient-to-br from-indigo-600 to-blue-700 p-6 rounded-2xl text-white shadow-xl relative overflow-hidden">
               <div className="relative z-10">
                 <div className="flex items-center justify-between mb-4">
                   <h3 className="font-bold text-xl flex items-center gap-2">
                     <Sparkles size={24} className="text-yellow-300" />
                     Smart AI Spending Advice
                   </h3>
                   <button 
                    className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-lg text-sm font-medium transition-all backdrop-blur-md"
                   >
                     Start Saving
                   </button>
                 </div>
                 
                
                   <div className="py-8 text-center text-indigo-100">
                     <p className="text-lg font-medium text-indigo-100">{randomAdvice}</p>
                   </div>
               </div>
               <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-gray-100 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-gray-800 text-lg">Transaction History</h3>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                      <input 
                        type="text" 
                        placeholder="Search..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9 pr-4 py-2 bg-gray-50 border border-gray-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-40 md:w-64"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                   <select 
                    value={filterType} 
                    onChange={(e) => setFilterType(e.target.value as any)}
                    className="px-3 py-1.5 bg-gray-50 border border-gray-100 rounded-lg text-xs font-semibold text-gray-600 outline-none"
                   >
                     <option value="All">All Types</option>
                     <option value="income">Income</option>
                     <option value="expense">Expense</option>
                   </select>

                   <select 
                    value={filterCategory} 
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="px-3 py-1.5 bg-gray-50 border border-gray-100 rounded-lg text-xs font-semibold text-gray-600 outline-none"
                   >
                     <option value="All">All Categories</option>
                     {Array.from(new Set(transactions.map(t => t.category))).map(cat => (
                       <option key={cat} value={cat}>{cat}</option>
                     ))}
                   </select>
                </div>
              </div>
              
              <div className="divide-y divide-gray-50 max-h-[600px] overflow-y-auto">
                {filteredTransactions.length === 0 ? (
                  <div className="p-12 text-center text-gray-500">
                    No transactions found matching your criteria.
                  </div>
                ) : (
                  filteredTransactions.map((t) => (
                    <div key={t.id} className="p-4 flex items-center justify-between hover:bg-gray-50 transition-colors group">
                      <div className="flex items-center gap-4">
                        <div className={`p-3 rounded-xl ${t.type === 'income' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                          {t.type === 'income' ? <ArrowUpRight size={20} /> : <ArrowDownLeft size={20} />}
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900 line-clamp-1">{t.title}</p>
                          <div className="flex items-center gap-2 text-xs text-gray-500 uppercase tracking-wider">
                            <span className="font-medium text-blue-600/70">{t.category}</span>
                            <span>•</span>
                            <span>{format(t.date.toDate(), 'dd MMM yyyy')}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <p className={`font-bold text-lg whitespace-nowrap ${t.type === 'income' ? 'text-green-600' : 'text-gray-900'}`}>
                          {t.type === 'income' ? '+' : '-'}₹{t.amount.toLocaleString()}
                        </p>
                        <button 
                          onClick={() => handleDeleteTransaction(t.id)}
                          className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Sidebar / Insights */}
          <div className="space-y-8">
            {/* Category Breakdown */}
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
              <h3 className="font-bold text-gray-800 mb-6 flex items-center gap-2">
                <Filter size={20} className="text-orange-500" />
                Category Breakdown
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend iconType="circle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Quick Actions / Tips */}
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
               <h3 className="font-bold text-gray-800 mb-4 tracking-tight">Savings Goal</h3>
               <div className="space-y-4">
                 <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Monthly Savings</span>
                    <span className="font-bold text-green-600">{Math.max(0, Math.round((stats.balance / (stats.income || 1)) * 100))}%</span>
                 </div>
                 <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, (stats.balance / (stats.income || 1)) * 100)}%` }}
                      className="bg-blue-600 h-full rounded-full shadow-sm shadow-blue-200"
                    />
                 </div>
                 <p className="text-xs text-gray-400">Targeting 20% savings rate each month helps you build wealth faster.</p>
               </div>
            </div>
            
            <div className="bg-blue-600 p-6 rounded-2xl text-white shadow-lg overflow-hidden relative group">
               <div className="relative z-10">
                 <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mb-4 backdrop-blur-md">
                    <Calendar className="text-white" />
                 </div>
                 <h4 className="font-bold text-lg mb-2">Monthly Summary</h4>
                 <p className="text-blue-100 text-sm mb-4 leading-relaxed">View your detailed financial report for {format(new Date(), 'MMMM')}.</p>
                 <button 
                  onClick={() => setShowReport(true)}
                  className="flex items-center gap-2 text-sm font-bold bg-white text-blue-600 px-4 py-2 rounded-lg hover:bg-blue-50 transition-all"
                 >
                   View Report <ChevronRight size={16} />
                 </button>
               </div>
               <div className="absolute bottom-0 right-0 -mb-8 -mr-8 w-32 h-32 bg-white/10 rounded-full blur-2xl transition-transform group-hover:scale-125" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard: React.FC<{ title: string, amount: number, icon: React.ReactNode, color: string }> = ({ 
  title, amount, icon, color 
}) => (
  <motion.div 
    whileHover={{ y: -4 }}
    className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-start gap-4"
  >
    <div className={`p-4 rounded-xl ${color}`}>
      {icon}
    </div>
    <div>
      <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">{title}</p>
      <h4 className="text-2xl font-bold text-gray-900 mt-1">₹{amount.toLocaleString()}</h4>
    </div>
  </motion.div>
);

const ReportModal: React.FC<{ 
  transactions: Transaction[], 
  stats: { income: number, expenses: number, balance: number },
  onClose: () => void 
}> = ({ transactions, stats, onClose }) => {
  const currentMonthTransactions = transactions.filter(t => 
    format(t.date.toDate(), 'yyyy-MM') === format(new Date(), 'yyyy-MM')
  );

  const highestExpense = currentMonthTransactions
    .filter(t => t.type === 'expense')
    .sort((a, b) => b.amount - a.amount)[0];

  const savingsRate = stats.income > 0 ? (stats.balance / stats.income) * 100 : 0;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl"
      >
        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-blue-600 text-white">
          <h2 className="text-xl font-bold">Monthly Financial Report</h2>
          <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-full text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-8 space-y-8 overflow-y-auto max-h-[80vh]">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
             <ReportStat label="Inc." value={stats.income} color="text-green-600" />
             <ReportStat label="Exp." value={stats.expenses} color="text-red-600" />
             <ReportStat label="Bal." value={stats.balance} color="text-blue-600" />
             <ReportStat label="Save %" value={`${Math.round(savingsRate)}%`} color="text-indigo-600" />
          </div>

          <div className="space-y-4">
             <h3 className="font-bold text-gray-800 flex items-center gap-2">
               <TrendingUp size={18} className="text-blue-600" />
               Key Insights
             </h3>
             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                   <p className="text-xs text-gray-500 uppercase font-bold mb-1">Highest Single Expense</p>
                   {highestExpense ? (
                     <div>
                       <p className="text-lg font-bold text-gray-900 line-clamp-1">{highestExpense.title}</p>
                       <p className="text-xl font-black text-red-600">₹{highestExpense.amount.toLocaleString()}</p>
                     </div>
                   ) : <p className="text-gray-400">No expenses recorded.</p>}
                </div>
                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                   <p className="text-xs text-gray-500 uppercase font-bold mb-1">Savings Status</p>
                   <p className="text-lg font-bold text-gray-900">
                     {savingsRate >= 20 ? 'Excellent!' : savingsRate > 0 ? 'On Track' : 'Needs Attention'}
                   </p>
                   <p className="text-sm text-gray-500">Your savings rate is {Math.round(savingsRate)}%.</p>
                </div>
             </div>
          </div>

          <div className="space-y-4">
             <h3 className="font-bold text-gray-800 flex items-center gap-2 text-lg">
               <ReceiptText size={18} className="text-blue-600" />
               Month's Top Transactions
             </h3>
             <div className="space-y-2">
                {currentMonthTransactions.slice(0, 5).map(t => (
                  <div key={t.id} className="flex items-center justify-between p-3 bg-white border border-gray-100 rounded-xl hover:shadow-sm transition-all">
                    <div className="flex items-center gap-3">
                       <span className={`w-2 h-2 rounded-full ${t.type === 'income' ? 'bg-green-500' : 'bg-red-500'}`} />
                       <span className="font-medium text-gray-800">{t.title}</span>
                    </div>
                    <span className={`font-bold ${t.type === 'income' ? 'text-green-600' : 'text-gray-900'}`}>
                      {t.type === 'income' ? '+' : '-'}₹{t.amount.toLocaleString()}
                    </span>
                  </div>
                ))}
             </div>
          </div>

          <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100">
             <p className="text-sm text-blue-700 font-medium leading-relaxed italic">
               "Financial freedom is available to those who learn about it and work for it."
             </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const ReportStat: React.FC<{ label: string, value: string | number, color: string }> = ({ label, value, color }) => (
  <div className="text-center p-3 bg-gray-50 rounded-2xl border border-gray-100">
    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{label}</p>
    <p className={`text-lg font-bold ${color}`}>
      {typeof value === 'number' ? `₹${value.toLocaleString()}` : value}
    </p>
  </div>
);
