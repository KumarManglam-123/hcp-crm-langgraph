import axios from 'axios'

const BASE_URL = 'http://localhost:8000/api'

export const api = axios.create({ baseURL: BASE_URL })

export const createInteraction = (data) => api.post('/interactions', data)
export const updateInteraction = (id, data) => api.put(`/interactions/${id}`, data)
export const listInteractions = () => api.get('/interactions')
export const sendChatMessage = (message) => api.post('/chat', { message })
export const summarizeVoiceNote = (transcript) => api.post('/voice-note/summarize', { transcript })
export const getFollowups = (id) => api.get(`/interactions/${id}/followups`)
