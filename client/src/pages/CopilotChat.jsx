import { useState, useRef, useEffect } from 'react'
import { Send, Loader2, FileText, AlertTriangle, CheckCircle, X, Copy, Download, Sparkles } from 'lucide-react'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { cn } from '../utils/cn'
import { format } from 'date-fns'

const SUGGESTED_QUESTIONS = [
  "What should I do during a flood?",
  "How do I prepare for an earthquake?",
  "Is it safe near [my location] right now?",
  "What are the evacuation procedures for wildfires?",
  "Where can I find emergency shelters?",
  "How do I treat water for drinking in an emergency?",
]

export function CopilotChat() {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Welcome to Disaster Intelligence, powered by Gemini. I'm your AI assistant grounded in official disaster guidelines and real-time hazard data. 

I can help you with:
• **Safety guidance** from NDMA and official sources
• **Real-time hazard information** for your area
• **Emergency preparedness** steps
• **Evacuation and shelter** information

What would you like to know?`,
      timestamp: new Date(),
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [showSuggestions, setShowSuggestions] = useState(true)
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!input.trim() || loading) return

    const userMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setShowSuggestions(false)
    setLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/copilot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage.content, history: messages.slice(-6) }),
      })

      if (!response.ok) throw new Error('Failed to get response')

      const data = await response.json()
      
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.answer,
        sources: data.sources,
        timestamp: new Date(),
      }])
    } catch (err) {
      setError(err.message)
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'I\'m sorry, I encountered an error. Please try again or check your connection.',
        timestamp: new Date(),
      }])
    } finally {
      setLoading(false)
    }
  }

  const handleSuggestionClick = (question) => {
    setInput(question)
    handleSubmit(new Event('submit'))
  }

  const copyMessage = (content) => {
    navigator.clipboard.writeText(content)
  }

  return (
    <div className="h-full flex flex-col">
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-surface-900 flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-primary-600" />
          Ask Gemini
        </h1>
        <p className="text-surface-500 mt-1">
          Get grounded guidance from official disaster documents and real-time hazard data — powered by <strong>Google Gemini</strong>
        </p>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden card">
        <div className="flex-1 overflow-y-auto p-4 space-y-4" role="log" aria-live="polite">
          {showSuggestions && messages.length === 1 && (
            <div className="animate-fade-in">
              <p className="text-sm font-medium text-surface-700 mb-3">Suggested questions:</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    onClick={() => handleSuggestionClick(q)}
                    className="btn-secondary btn-sm text-left px-3 py-2 hover:bg-primary-50 hover:border-primary-200"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                'flex gap-3 animate-fade-in',
                msg.role === 'user' ? 'justify-end' : ''
              )}
            >
              <div className={cn(
                'flex-1 max-w-[80%] lg:max-w-[70%]',
                msg.role === 'user' ? 'text-right' : ''
              )}>
                <div className={cn(
                  'inline-block px-4 py-2.5 rounded-2xl text-sm',
                  msg.role === 'user'
                    ? 'bg-primary-600 text-white rounded-tr-sm'
                    : 'bg-surface-100 text-surface-900 rounded-tl-sm'
                )}>
                  <div className="whitespace-pre-wrap">{msg.content}</div>
                  {msg.sources && msg.sources.length > 0 && (
                    <details className="mt-2 text-left">
                      <summary className="text-xs text-surface-500 hover:text-surface-700 cursor-pointer flex items-center gap-1">
                        <FileText className="w-3 h-3" />
                        Sources ({msg.sources.length})
                      </summary>
                      <ul className="mt-2 space-y-1 text-xs text-surface-600">
                        {msg.sources.map((source, i) => (
                          <li key={i} className="flex items-center gap-1">
                            <FileText className="w-3 h-3" />
                            <span>{source.title || source.source}</span>
                            {source.relevance && <span className="text-surface-400">({(source.relevance * 100).toFixed(0)}%)</span>}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
                <div className="flex items-center gap-1 mt-1 justify-end">
                  <span className="text-xs text-surface-400">
                    {format(msg.timestamp, 'HH:mm')}
                  </span>
                  <button
                    onClick={() => copyMessage(msg.content)}
                    className="p-1 rounded hover:bg-surface-200 text-surface-400 hover:text-surface-600"
                    aria-label="Copy message"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex gap-3 animate-fade-in">
              <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                <Loader2 className="w-5 h-5 text-primary-600 animate-spin-slow" />
              </div>
              <div className="bg-surface-100 rounded-2xl rounded-tl-sm px-4 py-2.5">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-surface-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 bg-surface-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 bg-surface-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="flex gap-3 animate-fade-in">
              <div className="w-8 h-8 rounded-full bg-danger-100 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 text-danger-600" />
              </div>
              <div className="bg-danger-50 rounded-2xl rounded-tl-sm px-4 py-2.5 border border-danger-200">
                <p className="text-sm text-danger-700">{error}</p>
                <button
                  onClick={() => { setError(null); handleSubmit(new Event('submit')) }}
                  className="text-xs text-danger-600 hover:underline mt-1 inline-block"
                >
                  Try again
                </button>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <div className="border-t border-surface-200 p-4 bg-surface-50">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about disaster safety, evacuation, preparation..."
              rows={1}
              className="flex-1 input resize-none min-h-[44px] max-h-32"
              disabled={loading}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSubmit(e)
                }
              }}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="btn-primary self-end h-[44px] px-6"
              aria-label="Send message"
            >
              {loading ? (
                <LoadingSpinner size="sm" />
              ) : (
                <Send className="w-5 h-5" />
              )}
            </button>
          </form>
          <p className="text-xs text-surface-500 text-center mt-2">
            Press Enter to send, Shift+Enter for new line
          </p>
        </div>
      </div>
    </div>
  )
}