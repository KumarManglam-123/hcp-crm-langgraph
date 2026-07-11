import { useSelector, useDispatch } from 'react-redux'
import { useState } from 'react'
import {
  updateField, addMaterial, addSample, setSentiment,
  setLastSavedId, applyFormPatch, setSuggestedFollowups
} from '../features/interactionSlice'
import { createInteraction, updateInteraction, summarizeVoiceNote, getFollowups } from '../api'

export default function InteractionForm() {
  const dispatch = useDispatch()
  const form = useSelector((s) => s.interaction.form)
  const suggestedFollowups = useSelector((s) => s.interaction.suggestedFollowups)
  const lastSavedId = useSelector((s) => s.interaction.lastSavedId)
  const [materialInput, setMaterialInput] = useState('')
  const [sampleInput, setSampleInput] = useState('')
  const [voiceTranscript, setVoiceTranscript] = useState('')
  const [showVoiceBox, setShowVoiceBox] = useState(false)
  const [voiceConsent, setVoiceConsent] = useState(false)
  const [saving, setSaving] = useState(false)

  const handleChange = (field) => (e) => {
    dispatch(updateField({ field, value: e.target.value }))
  }

  const handleAddMaterial = () => {
    if (!materialInput.trim()) return
    dispatch(addMaterial(materialInput.trim()))
    setMaterialInput('')
  }

  const handleAddSample = () => {
    if (!sampleInput.trim()) return
    dispatch(addSample(sampleInput.trim()))
    setSampleInput('')
  }

  const handleVoiceSummarize = async () => {
    if (!voiceTranscript.trim()) return
    const res = await summarizeVoiceNote(voiceTranscript)
    dispatch(applyFormPatch({ topics_discussed: res.data.summary }))
    setShowVoiceBox(false)
    setVoiceTranscript('')
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      let id = lastSavedId
      if (id) {
        await updateInteraction(id, form)
      } else {
        const res = await createInteraction(form)
        id = res.data.id
        dispatch(setLastSavedId(id))
      }
      const followupsRes = await getFollowups(id)
      dispatch(setSuggestedFollowups(followupsRes.data.suggested_followups))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="form-panel">
      <div className="panel-title">Interaction Details</div>

      <div className="row-2">
        <div className="field">
          <label>HCP Name</label>
          <input value={form.hcp_name} onChange={handleChange('hcp_name')} placeholder="Search or select HCP..." />
        </div>
        <div className="field">
          <label>Interaction Type</label>
          <select value={form.interaction_type} onChange={handleChange('interaction_type')}>
            <option>Meeting</option>
            <option>Call</option>
            <option>Email</option>
            <option>Conference</option>
          </select>
        </div>
      </div>

      <div className="row-2">
        <div className="field">
          <label>Date</label>
          <input type="date" value={form.interaction_date} onChange={handleChange('interaction_date')} />
        </div>
        <div className="field">
          <label>Time</label>
          <input type="time" value={form.interaction_time} onChange={handleChange('interaction_time')} />
        </div>
      </div>

      <div className="field">
        <label>Attendees</label>
        <input value={form.attendees} onChange={handleChange('attendees')} placeholder="Enter names or search..." />
      </div>

      <div className="field">
        <label>Topics Discussed</label>
        <textarea value={form.topics_discussed} onChange={handleChange('topics_discussed')} placeholder="Enter key discussion points..." />
      </div>

      <button className="voice-btn" onClick={() => setShowVoiceBox(!showVoiceBox)}>
        🎙 Summarize from Voice Note (Requires Consent)
      </button>

      {showVoiceBox && (
        <div className="field">
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 400 }}>
            <input
              type="checkbox"
              checked={voiceConsent}
              onChange={(e) => setVoiceConsent(e.target.checked)}
            />
            I confirm the HCP consented to this interaction being recorded/summarized
          </label>
          <textarea
            value={voiceTranscript}
            onChange={(e) => setVoiceTranscript(e.target.value)}
            placeholder="Paste voice note transcript here..."
            disabled={!voiceConsent}
          />
          <button className="voice-btn" onClick={handleVoiceSummarize} disabled={!voiceConsent}>
            Summarize with AI
          </button>
        </div>
      )}

      <div className="field">
        <label>Materials Shared</label>
        <div className="material-row">
          <input
            style={{ border: 'none', flex: 1 }}
            value={materialInput}
            onChange={(e) => setMaterialInput(e.target.value)}
            placeholder={form.materials_shared.length ? form.materials_shared.join(', ') : 'No materials added'}
          />
          <button onClick={handleAddMaterial}>Search/Add</button>
        </div>
      </div>

      <div className="field">
        <label>Samples Distributed</label>
        <div className="material-row">
          <input
            style={{ border: 'none', flex: 1 }}
            value={sampleInput}
            onChange={(e) => setSampleInput(e.target.value)}
            placeholder={form.samples_distributed.length ? form.samples_distributed.join(', ') : 'No samples added'}
          />
          <button onClick={handleAddSample}>Add Sample</button>
        </div>
      </div>

      <div className="field">
        <label>Observed/Inferred HCP Sentiment</label>
        <div className="sentiment-row">
          {['Positive', 'Neutral', 'Negative'].map((s) => (
            <label key={s}>
              <input
                type="radio"
                checked={form.sentiment === s}
                onChange={() => dispatch(setSentiment(s))}
              />
              {s}
            </label>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Outcomes</label>
        <textarea value={form.outcomes} onChange={handleChange('outcomes')} placeholder="Key outcomes or agreements..." />
      </div>

      <div className="field">
        <label>Follow-up Actions</label>
        <textarea value={form.followup_actions} onChange={handleChange('followup_actions')} placeholder="Enter next steps or tasks..." />
      </div>

      <div className="followups-box">
        <strong style={{ fontSize: 11 }}>AI Suggested Follow-ups:</strong>
        {suggestedFollowups.map((f, i) => (
          <div key={i}>+ {f}</div>
        ))}
      </div>

      <button className="save-btn" onClick={handleSave} disabled={saving}>
        {saving ? 'Saving...' : lastSavedId ? 'Update Interaction' : 'Log Interaction'}
      </button>
    </div>
  )
}
