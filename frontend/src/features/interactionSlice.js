import { createSlice } from '@reduxjs/toolkit'

const initialState = {
  form: {
    hcp_name: '',
    interaction_type: 'Meeting',
    interaction_date: '',
    interaction_time: '',
    attendees: '',
    topics_discussed: '',
    materials_shared: [],
    samples_distributed: [],
    sentiment: 'Neutral',
    outcomes: '',
    followup_actions: ''
  },
  suggestedFollowups: [],
  lastSavedId: null,
  chatMessages: [
    { role: 'assistant', text: 'Log interaction details here (e.g., "Met Dr. Smith, discussed Product X efficacy, positive sentiment, shared brochure") or ask for help.' }
  ]
}

const interactionSlice = createSlice({
  name: 'interaction',
  initialState,
  reducers: {
    updateField(state, action) {
      const { field, value } = action.payload
      state.form[field] = value
    },
    addMaterial(state, action) {
      state.form.materials_shared.push(action.payload)
    },
    addSample(state, action) {
      state.form.samples_distributed.push(action.payload)
    },
    setSentiment(state, action) {
      state.form.sentiment = action.payload
    },
    setSuggestedFollowups(state, action) {
      state.suggestedFollowups = action.payload
    },
    setLastSavedId(state, action) {
      state.lastSavedId = action.payload
    },
    addChatMessage(state, action) {
      state.chatMessages.push(action.payload)
    },
    resetForm(state) {
      state.form = initialState.form
    },
    applyFormPatch(state, action) {
      state.form = { ...state.form, ...action.payload }
    }
  }
})

export const {
  updateField, addMaterial, addSample, setSentiment,
  setSuggestedFollowups, setLastSavedId, addChatMessage,
  resetForm, applyFormPatch
} = interactionSlice.actions

export default interactionSlice.reducer
