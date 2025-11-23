import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, TrendingDown, DollarSign, Activity, ArrowRight } from 'lucide-react';
import api from '../lib/api';
import type { Stats, Transaction } from '../types';

const Dashboard = () => {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, transactionsRes] = await Promise.all([
        api.get('/transactions/stats'),
        api.get('/transactions?limit=5'),
      ]);
      setStats(statsRes.data);
      setRecentTransactions(transactionsRes.data.slice(0, 5));
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">Dashboard</h1>
        <p className="text-gray-400">Overview of your financial health</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="card hover:scale-105 transition-transform duration-200">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-green-500/10 rounded-lg">
              <TrendingUp className="text-green-500" size={24} />
            </div>
          </div>
          <p className="text-gray-400 text-sm mb-1">Total Income</p>
          <p className="text-2xl font-bold text-white">${stats?.totalIncome.toFixed(2) || '0.00'}</p>
        </div>

        <div className="card hover:scale-105 transition-transform duration-200">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-red-500/10 rounded-lg">
              <TrendingDown className="text-red-500" size={24} />
            </div>
          </div>
          <p className="text-gray-400 text-sm mb-1">Total Expenses</p>
          <p className="text-2xl font-bold text-white">${stats?.totalExpense.toFixed(2) || '0.00'}</p>
        </div>

        <div className="card hover:scale-105 transition-transform duration-200">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-primary-500/10 rounded-lg">
              <DollarSign className="text-primary-500" size={24} />
            </div>
          </div>
          <p className="text-gray-400 text-sm mb-1">Balance</p>
          <p className={`text-2xl font-bold ${(stats?.balance || 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
            ${stats?.balance.toFixed(2) || '0.00'}
          </p>
        </div>

        <div className="card hover:scale-105 transition-transform duration-200">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-purple-500/10 rounded-lg">
              <Activity className="text-purple-500" size={24} />
            </div>
          </div>
          <p className="text-gray-400 text-sm mb-1">Transactions</p>
          <p className="text-2xl font-bold text-white">{stats?.transactionCount || 0}</p>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-white">Recent Transactions</h2>
          <Link
            to="/transactions"
            className="flex items-center space-x-1 text-primary-400 hover:text-primary-300 transition-colors"
          >
            <span className="text-sm">View All</span>
            <ArrowRight size={16} />
          </Link>
        </div>

        {recentTransactions.length === 0 ? (
          <p className="text-gray-400 text-center py-8">No transactions yet. Start by adding one!</p>
        ) : (
          <div className="space-y-3">
            {recentTransactions.map((transaction) => (
              <div
                key={transaction.id}
                className="flex items-center justify-between p-4 bg-gray-900/50 rounded-lg hover:bg-gray-900 transition-colors"
              >
                <div className="flex-1">
                  <p className="font-medium text-white">{transaction.description}</p>
                  <p className="text-sm text-gray-400">
                    {new Date(transaction.date).toLocaleDateString()} • {transaction.category}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`font-bold ${
                      transaction.type === 'income' ? 'text-green-500' : 'text-red-500'
                    }`}
                  >
                    {transaction.type === 'income' ? '+' : '-'}${transaction.amount.toFixed(2)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
