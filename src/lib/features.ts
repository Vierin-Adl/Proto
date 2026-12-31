/**
 * Sending through Gmail is switched off: company policy does not allow it for now.
 * Set NEXT_PUBLIC_GMAIL_SENDING=on and rebuild to bring it back.
 */
export const gmailSendingEnabled = () => process.env.NEXT_PUBLIC_GMAIL_SENDING === "on";
