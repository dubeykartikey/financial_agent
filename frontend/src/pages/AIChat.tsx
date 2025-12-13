import { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { Send, Bot, User, Sparkles, Paperclip, X } from 'lucide-react';
import api from '../lib/api';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

const AIChat = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Hello! I\'m your AI financial assistant. You can ask me questions like "How much did I spend on food last month?" or "What are my top spending categories?"',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [insights, setInsights] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchHistory();
    fetchInsights();
  }, []);

  const fetchHistory = async () => {
    try {
      const response = await api.get('/ai/history');
      if (response.data && response.data.length > 0) {
        setMessages(response.data);
      }
    } catch (error) {
      console.error('Error fetching chat history:', error);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchInsights = async () => {
    try {
      const response = await api.get('/ai/insights');
      setInsights(response.data.insights);
    } catch (error) {
      console.error('Error fetching insights:', error);
    }
  };

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !selectedFile) || loading) return;

    const userMessage = input.trim();
    const headers = {
      'Content-Type': 'multipart/form-data',
    };

    setLoading(true);

    try {
      if (selectedFile) {
        // Handle File Upload Scan
        setMessages((prev) => [...prev, { role: 'user', content: `[Uploaded Image: ${selectedFile.name}] ${userMessage}` }]);
        setInput('');
        setSelectedFile(null);

        const formData = new FormData();
        formData.append('file', selectedFile);

        const response = await api.post('/ai/scan', formData, { headers });
        
        if (response.data.success) {
           const tx = response.data.transaction;
           const successMsg = `Transaction Created!\n- **Amount**: $${tx.amount}\n- **Description**: ${tx.description}\n- **Date**: ${new Date(tx.date).toLocaleDateString()}`;
           setMessages((prev) => [...prev, { role: 'assistant', content: successMsg }]);
        } else {
           setMessages((prev) => [...prev, { role: 'assistant', content: response.data.message || 'Failed to scan image.' }]);
        }

      } else {
        // Handle Normal Chat
        setInput('');
        setMessages((prev) => [...prev, { role: 'user', content: userMessage }]);
        const response = await api.post('/ai/chat', { message: userMessage });
        setMessages((prev) => [...prev, { role: 'assistant', content: response.data.response }]);
      }

      fetchInsights();
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' },
      ]);
    } finally {
      setLoading(false);
      setSelectedFile(null);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleQuickQuestion = (question: string) => {
    setInput(question);
  };

  const quickQuestions = [
    'How much did I spend on food last month?',
    'What are my top 3 spending categories?',
    'Show me my spending trends',
    'How can I save more money?',
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2 flex items-center">
          <Sparkles className="mr-3 text-primary-500" size={32} />
          AI Financial Assistant
        </h1>
        <p className="text-gray-400">Ask me anything about your finances</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chat Area */}
        <div className="lg:col-span-2">
          <div className="card h-[600px] flex flex-col">
            {/* Messages */}
            <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`flex items-start space-x-3 max-w-[80%] ${
                      message.role === 'user' ? 'flex-row-reverse space-x-reverse' : ''
                    }`}
                  >
                    <div
                      className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                        message.role === 'user'
                          ? 'bg-primary-600'
                          : 'bg-gradient-to-br from-purple-500 to-pink-500'
                      }`}
                    >
                      {message.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                    </div>
                    <div
                      className={`p-4 rounded-2xl ${
                        message.role === 'user'
                          ? 'bg-primary-600 text-white'
                          : 'bg-gray-800 text-gray-100'
                      }`}
                    >
                      <div className="prose prose-invert max-w-none text-sm">
                        <ReactMarkdown>{message.content}</ReactMarkdown>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="flex items-start space-x-3 max-w-[80%]">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-gradient-to-br from-purple-500 to-pink-500">
                      <Bot size={16} />
                    </div>
                    <div className="p-4 rounded-2xl bg-gray-800">
                      <div className="flex space-x-2">
                        <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce delay-100"></div>
                        <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce delay-200"></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <form onSubmit={handleSubmit} className="flex space-x-2 items-end">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                className="hidden"
                accept="image/*"
              />
              
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`p-3 rounded-lg transition-colors ${
                  selectedFile 
                    ? 'bg-primary-600 text-white' 
                    : 'bg-gray-800 text-gray-400 hover:text-white'
                }`}
                title="Upload Receipt"
              >
                <Paperclip size={20} />
              </button>

              <div className="flex-1 flex flex-col space-y-2">
                {selectedFile && (
                   <div className="flex items-center justify-between bg-gray-800 px-3 py-1 rounded text-xs text-gray-300">
                      <span>{selectedFile.name} (Ready to scan)</span>
                      <button type="button" onClick={() => setSelectedFile(null)} className="text-gray-500 hover:text-white">
                        <X size={14} />
                      </button>
                   </div>
                )}
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={selectedFile ? "Add a note (optional)..." : "Ask about finances or upload a receipt..."}
                  className="input-field w-full"
                  disabled={loading}
                />
              </div>

              <button
                type="submit"
                disabled={loading || (!input.trim() && !selectedFile)}
                className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed px-6 py-3"
              >
                <Send size={18} />
              </button>
            </form>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Questions */}
          <div className="card">
            <h3 className="text-lg font-semibold text-white mb-4">Quick Questions</h3>
            <div className="space-y-2">
              {quickQuestions.map((question, index) => (
                <button
                  key={index}
                  onClick={() => handleQuickQuestion(question)}
                  className="w-full text-left p-3 bg-gray-900/50 hover:bg-gray-900 rounded-lg text-sm text-gray-300 hover:text-white transition-colors"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>

          {/* AI Insights */}
          <div className="card">
            <h3 className="text-lg font-semibold text-white mb-4">AI Insights</h3>
            {insights.length === 0 ? (
              <p className="text-gray-400 text-sm">Loading insights...</p>
            ) : (
              <div className="space-y-3">
                {insights.map((insight, index) => (
                  <div key={index} className="p-3 bg-primary-500/10 border border-primary-500/20 rounded-lg">
                    <p className="text-sm text-gray-300">{insight}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIChat;
