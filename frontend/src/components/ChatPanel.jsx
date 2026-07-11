import { useState, useRef, useEffect } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { addChatMessage } from '../features/interactionSlice'
import { sendChatMessage } from '../api'

export default function ChatPanel() {
  const dispatch = useDispatch()
  const messages = useSelector((s) => s.interaction.chatMessages)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async () => {
    if (!input.trim()) return
    const userText = input.trim()
    dispatch(addChatMessage({ role: 'user', text: userText }))
    setInput('')
    setLoading(true)
    try {
      const res = await sendChatMessage(userText)
      dispatch(addChatMessage({
        role: 'assistant',
        text: res.data.reply,
        tools: res.data.tool_calls
      }))
    } catch (err) {
      dispatch(addChatMessage({ role: 'assistant', text: 'Error reaching AI assistant. Is the backend running?' }))
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleSend()
  }

  return (
    <div className="chat-panel">
      <div className="chat-header">🤖 AI Assistant</div>
      <div className="chat-subheader">Log interaction via chat</div>
      <div className="chat-messages">
        {messages.map((m, i) => (
          <div key={i} className={`chat-bubble ${m.role === 'user' ? 'user' : ''}`}>
            {m.text}
            {m.tools && m.tools.length > 0 && (
              <div>
                {m.tools.map((t, j) => (
                  <span key={j} className="tool-tag">{t}</span>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && <div className="chat-bubble">Thinking...</div>}
        <div ref={bottomRef} />
      </div>
      <div className="chat-input-row">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe interaction..."
        />
        <button onClick={handleSend}>⚡ Log</button>
      </div>
    </div>
  )
}
