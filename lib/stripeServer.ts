import Stripe from 'stripe'

let client: Stripe | null = null

/**
 * The server's Stripe client, created on first use instead of when the file loads.
 * Builds (e.g. Vercel previews, which have no Stripe key) can then load payment
 * routes without the key; requests still use STRIPE_SECRET_KEY exactly as before.
 */
export const stripe: Stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    client ??= new Stripe(process.env.STRIPE_SECRET_KEY!)
    const value = (client as any)[prop]
    return typeof value === 'function' ? value.bind(client) : value
  },
})
