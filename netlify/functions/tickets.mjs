// POST /api/tickets
// Receives a support ticket submission and stores it in Netlify Blobs
// A scheduled function or webhook can process these for email delivery
//
// Request body:
// {
//   type: "hug" | "note" | "thank-you" | "bug" | "feature" | "compliment",
//   message: string,
//   isAnonymous: boolean,
//   name?: string,
//   email?: string,
// }

import { getStore } from '@netlify/blobs'

const TICKET_TYPES = {
  'hug': { label: 'Hug', emoji: '🤗' },
  'note': { label: 'Note', emoji: '📝' },
  'thank-you': { label: 'Thank You', emoji: '🙏' },
  'bug': { label: 'Bug Report', emoji: '🐛' },
  'feature': { label: 'Feature Request', emoji: '✨' },
  'compliment': { label: 'Compliment', emoji: '⭐' },
}

const HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex',
}

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } })

const isValidTicketType = (type) => Object.prototype.hasOwnProperty.call(TICKET_TYPES, type)

const sanitizeInput = (str) => {
  if (typeof str !== 'string') return ''
  return str.slice(0, 10000).trim()
}

export const handleTickets = async (req, context) => {
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405, { allow: 'POST' })
  }

  // Check origin
  const allowed = new Set([new URL(req.url).origin])
  const site = req.headers.get('sec-fetch-site')
  if (!allowed.has(req.headers.get('origin')) || (site && site !== 'same-origin')) {
    return json({ error: 'Forbidden' }, 403)
  }

  try {
    const raw = await req.text()
    if (raw.length > 50000) return json({ error: 'Too large' }, 413)

    let body
    try {
      body = JSON.parse(raw)
    } catch {
      return json({ error: 'Invalid JSON' }, 400)
    }

    // Validation
    if (!isValidTicketType(body.type)) {
      return json({ error: 'Invalid ticket type' }, 400)
    }

    const message = sanitizeInput(body.message)
    if (!message) {
      return json({ error: 'Message cannot be empty' }, 400)
    }

    let name = null
    let email = null

    if (!body.isAnonymous) {
      name = sanitizeInput(body.name)
      email = sanitizeInput(body.email)
      if (!name) {
        return json({ error: 'Name is required for non-anonymous tickets' }, 400)
      }
      if (!email || !email.includes('@')) {
        return json({ error: 'Valid email is required for non-anonymous tickets' }, 400)
      }
    }

    const ticket = {
      type: body.type,
      message,
      isAnonymous: body.isAnonymous,
      name,
      email,
      timestamp: new Date().toISOString(),
    }

    // Store ticket in Blobs for reference and processing
    try {
      const store = getStore({ name: 'tickets', consistency: 'strong' })
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
      await store.set(id, JSON.stringify(ticket))
      
      // Log ticket submission for email processing via webhook/scheduled function
      console.log(`New support ticket: ${id}`, ticket)
    } catch (err) {
      console.error('Failed to store ticket:', err)
      return json(
        { error: 'Failed to process ticket', details: err.message },
        500
      )
    }

    return json({
      success: true,
      message: 'Ticket sent successfully',
      ticketType: body.type,
    })
  } catch (error) {
    console.error('Unexpected error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
}

export default handleTickets

export const config = { path: '/api/tickets' }
