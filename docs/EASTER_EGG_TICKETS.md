# Easter Egg: Support Ticket System

A fun, interactive support ticket system inspired by Knock Knock notepads (like "Awesome Citation" and "Random Note of Kindness"). Hidden at `/ticket`, it allows visitors to send hugs, notes, thank yous, bug reports, feature requests, and compliments.

## Features

### Ticket Types
- 🤗 **Hug** - Send someone a virtual hug
- 📝 **Note** - Leave a note or message
- 🙏 **Thank You** - Say thanks
- 🐛 **Bug Report** - Report a bug
- ✨ **Feature Request** - Suggest a feature
- ⭐ **Compliment** - Give a compliment

### Submission Options
- **Anonymous Mode** (default): Send without providing contact info
- **With Callback Info**: Provide name and email to allow replies

### URL Parameters
Tickets can be accessed with a specific type pre-selected:
```
/ticket?type=hug
/ticket?type=thank-you
/ticket?type=feature
```

If an invalid type is provided, the user is shown the type selection screen.

### Random Mode
Access `/ticket` without a type parameter to see the type selection screen and choose randomly.

## Technical Details

### Frontend (`pages/ticket.vue`)
- Vue 3 Composition API component
- DaisyUI & Tailwind CSS for styling
- Smooth fade-in animations
- Form validation before submission
- Three-step flow: Type Selection → Form → Confirmation

### Backend (`netlify/functions/tickets.mjs`)
- Netlify Function handling POST requests
- Origin and referrer validation for CSRF protection
- Input sanitization (XSS prevention)
- Max input size enforcement (10KB per field, 50KB total)
- Stores tickets in Netlify Blobs under "tickets" store
- Logs ticket submissions for email processing via webhook or scheduled function

### Security Features
- ✅ Origin validation (same-origin only)
- ✅ Sanitized inputs (XSS prevention via truncation)
- ✅ Input size limits
- ✅ Invalid JSON rejection
- ✅ Prototype pollution prevention
- ✅ Email validation for non-anonymous tickets

## Email Integration

Tickets are stored in Netlify Blobs and logged to the console. To send emails:

### Option 1: Webhook (Recommended)
Set up a webhook to process tickets when they're stored:
1. Add a Netlify Edge Function or external service to listen for ticket storage
2. Query the Blobs store for new tickets
3. Send emails using your email service (SendGrid, Postmark, etc.)

### Option 2: Scheduled Function
Create a Netlify scheduled function (e.g., every hour) to:
1. Query all unprocessed tickets in Blobs
2. Send emails via your email service
3. Mark tickets as processed

### Example Email Integration
The tickets object contains:
```javascript
{
  type: "hug" | "note" | "thank-you" | "bug" | "feature" | "compliment",
  message: string,
  isAnonymous: boolean,
  name: string | null,
  email: string | null,
  timestamp: ISO-8601 string
}
```

## Usage

### For Visitors
1. Navigate to `/ticket`
2. Choose a ticket type or visit `/ticket?type=<type>`
3. Fill out the form (name and email optional for non-anonymous)
4. Submit and receive confirmation

### For Site Owner
1. Tickets are stored in Netlify Blobs under the "tickets" store
2. Set up email processing via webhook or scheduled function
3. Reply to non-anonymous submissions at their provided email address

## Customization

### Adding New Ticket Types
Edit `pages/ticket.vue` and `netlify/functions/tickets.mjs`:

1. Add to `ticketTypes` array in `pages/ticket.vue`:
```javascript
{ id: 'new-type', label: 'New Type', emoji: '📌', color: 'from-green-400 to-teal-400' }
```

2. Add to `TICKET_TYPES` object in `netlify/functions/tickets.mjs`:
```javascript
'new-type': { label: 'New Type', emoji: '📌' }
```

### Styling
- Colors use Tailwind CSS gradient syntax (e.g., `from-pink-400 to-rose-400`)
- DaisyUI components are used for form elements
- Animations are defined in the component's `<style>` block

## Testing

Security tests ensure inputs are properly sanitized. Run:
```bash
npm test
```

The tickets endpoint is tested for:
- Origin validation
- Method validation
- Input validation
- Size limits
- Payload handling

## Future Enhancements

- [ ] Add rate limiting per IP
- [ ] Add CAPTCHA for spam prevention
- [ ] Support file attachments
- [ ] Add ticket categories/tags
- [ ] Create admin dashboard for viewing tickets
- [ ] Add automatic email notifications
- [ ] Support multiple languages
