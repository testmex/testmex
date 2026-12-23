export interface Mail {
  to: string;
  subject: string;
}

export async function sendMail(mail: Mail): Promise<{ id: string }> {
  throw new Error(`No SMTP server to send "${mail.subject}"`);
}

export function isValidEmail(email: string): boolean {
  return /^[^@\s]+@[^@\s]+$/.test(email);
}
