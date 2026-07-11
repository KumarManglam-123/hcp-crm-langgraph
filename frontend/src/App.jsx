import InteractionForm from './components/InteractionForm'
import ChatPanel from './components/ChatPanel'

export default function App() {
  return (
    <div className="app-shell">
      <div className="app-header">Log HCP Interaction</div>
      <div className="main-grid">
        <InteractionForm />
        <ChatPanel />
      </div>
    </div>
  )
}
