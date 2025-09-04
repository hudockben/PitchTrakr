import Mailjet from 'node-mailjet';

if (!process.env.MAILJET_API_KEY || !process.env.MAILJET_SECRET_KEY) {
  throw new Error("MAILJET_API_KEY and MAILJET_SECRET_KEY environment variables must be set");
}

const mailjet = new Mailjet({
  apiKey: process.env.MAILJET_API_KEY,
  apiSecret: process.env.MAILJET_SECRET_KEY
});



interface PasswordResetEmailParams {
  to: string;
  resetToken: string;
}

export async function sendPasswordResetEmail(params: PasswordResetEmailParams): Promise<boolean> {
  try {
    const { to, resetToken } = params;
    
    // Construct reset URL - use Replit domain even in development
    const baseUrl = process.env.REPLIT_DEV_DOMAIN 
      ? `https://${process.env.REPLIT_DEV_DOMAIN}`
      : (process.env.NODE_ENV === 'production' 
        ? `https://${process.env.REPLIT_DOMAIN}` 
        : `http://localhost:5000`);
    const resetUrl = `${baseUrl}/login?reset=${resetToken}`;
    
    const subject = 'Reset Your PitchTrakr Password';
    
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #16a34a, #22c55e); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 28px;">⚾ PitchTrakr</h1>
          <p style="color: white; margin: 10px 0 0 0; opacity: 0.9;">Baseball Analytics Platform</p>
        </div>
        
        <div style="padding: 20px; background: #f8fafc; border-radius: 10px; margin-bottom: 30px;">
          <h2 style="color: #16a34a; margin-top: 0;">Password Reset Request</h2>
          <p style="font-size: 16px; line-height: 1.6; color: #374151;">
            We received a request to reset your password for your PitchTrakr account. If you didn't make this request, you can safely ignore this email.
          </p>
          
          <div style="text-align: center; margin: 30px 0;">
            <table cellpadding="0" cellspacing="0" style="margin: 0 auto;">
              <tr>
                <td style="background-color: #16a34a; border-radius: 8px; padding: 15px 30px;">
                  <a href="${resetUrl}" style="color: white; text-decoration: none; font-weight: bold; font-size: 16px; display: block;">
                    Reset Your Password
                  </a>
                </td>
              </tr>
            </table>
          </div>
          
          <div style="background: #fef3c7; padding: 15px; border-radius: 8px; border-left: 4px solid #f59e0b; margin: 20px 0;">
            <p style="margin: 0; color: #92400e; font-size: 14px;">
              <strong>⏰ Important:</strong><br>
              This password reset link expires in 1 hour for security purposes. If you need to reset your password after it expires, you'll need to request a new reset link.
            </p>
          </div>
          
          <div style="background: #e0f2fe; padding: 15px; border-radius: 8px; border-left: 4px solid #0369a1; margin: 20px 0;">
            <p style="margin: 0; color: #0c4a6e; font-size: 14px;">
              <strong>🔒 Security Notice</strong><br>
              If you didn't request this password reset, your account is still secure. Someone may have entered your email address by mistake. No action is needed on your part.
            </p>
          </div>
          
          <p style="font-size: 14px; color: #6b7280; margin-top: 20px;">
            Can't click the button? Copy and paste this link into your browser:<br>
            <span style="background: #f3f4f6; padding: 5px; border-radius: 4px; font-family: monospace; word-break: break-all;">${resetUrl}</span>
          </p>
        </div>
        
        <div style="text-align: center; color: #6b7280; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
          <p>This email was sent by PitchTrakr team management platform.</p>
          <p>If you continue to receive unwanted emails, please contact support.</p>
        </div>
      </div>
    `;

    const textContent = `
      PitchTrakr - Password Reset Request
      
      We received a request to reset your password for your PitchTrakr account.
      
      Reset your password by visiting this link: ${resetUrl}
      
      This link expires in 1 hour for security purposes.
      
      If you didn't request this password reset, your account is still secure and no action is needed.
      
      --
      PitchTrakr Team
    `;

    const senderEmail = process.env.MAILJET_VERIFIED_SENDER || 'noreply@replit.app';
    const senderName = 'PitchTrakr';
    
    console.log(`Sending password reset email from ${senderEmail} to ${to}`);

    const response = await mailjet.post('send', { version: 'v3.1' }).request({
      Messages: [
        {
          From: {
            Email: senderEmail,
            Name: senderName
          },
          To: [
            {
              Email: to,
              Name: to.split('@')[0]
            }
          ],
          Subject: subject,
          TextPart: textContent,
          HTMLPart: htmlContent
        }
      ]
    });

    console.log('Password reset email sent successfully:', {
      to,
      status: response.response.status,
      data: response.body
    });

    return true;
  } catch (error: any) {
    console.error('Failed to send password reset email:', error);
    if (error?.response) {
      console.error('Mailjet error response:', JSON.stringify(error.response.body, null, 2));
    }
    return false;
  }
}