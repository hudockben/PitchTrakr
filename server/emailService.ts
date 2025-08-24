import Mailjet from 'node-mailjet';

if (!process.env.MAILJET_API_KEY || !process.env.MAILJET_SECRET_KEY) {
  throw new Error("MAILJET_API_KEY and MAILJET_SECRET_KEY environment variables must be set");
}

const mailjet = new Mailjet({
  apiKey: process.env.MAILJET_API_KEY,
  apiSecret: process.env.MAILJET_SECRET_KEY
});

interface InvitationEmailParams {
  to: string;
  teamName: string;
  role: string;
  inviterName?: string;
  expiresAt: Date;
  invitationId: string;
}

export async function sendStaffInvitationEmail(params: InvitationEmailParams): Promise<boolean> {
  try {
    const { to, teamName, role, inviterName, expiresAt, invitationId } = params;
    
    const subject = `You're invited to join ${teamName} as ${role.replace('_', ' ')}`;
    
    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #1e40af, #3b82f6); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 28px;">⚾ PitchTrak</h1>
          <p style="color: white; margin: 10px 0 0 0; opacity: 0.9;">Baseball Team Management</p>
        </div>
        
        <div style="padding: 20px; background: #f8fafc; border-radius: 10px; margin-bottom: 30px;">
          <h2 style="color: #1e40af; margin-top: 0;">Team Invitation for ${teamName}</h2>
          <p style="font-size: 16px; line-height: 1.6; color: #374151;">
            ${inviterName ? `${inviterName} has` : 'You have been'} invited you to join <strong>${teamName}</strong> as a <strong>${role.replace('_', ' ').toUpperCase()}</strong> member on the PitchTrak platform.
          </p>
          
          <div style="background: #e0f2fe; padding: 15px; border-radius: 8px; border-left: 4px solid #0369a1; margin: 20px 0;">
            <p style="margin: 0; color: #0c4a6e; font-size: 14px;">
              <strong>🔒 Legitimate Team Invitation</strong><br>
              This email was sent through PitchTrak's official team management system. The link below takes you to the secure signup page hosted on Replit's platform.
            </p>
          </div>
          
          <div style="background: white; padding: 20px; border-radius: 8px; border-left: 4px solid #1e40af; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #1e40af;">How to Join:</h3>
            <ol style="color: #374151; line-height: 1.6;">
              <li>Click the secure signup link below (hosted on Replit's platform)</li>
              <li>Create your account using this email: ${to}</li>
              <li>You'll automatically be added to ${teamName} after signup</li>
            </ol>
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="https://${process.env.REPLIT_DEV_DOMAIN}?invite=${invitationId}" style="background: #1e40af; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Join ${teamName} →</a>
          </div>
          
          <div style="text-align: center; margin: 20px 0;">
            <p style="color: #374151; font-size: 14px;">
              <strong>Secure Link:</strong> <br>
              <a href="https://${process.env.REPLIT_DEV_DOMAIN}?invite=${invitationId}" style="color: #1e40af; text-decoration: underline;">https://${process.env.REPLIT_DEV_DOMAIN}?invite=${invitationId}</a><br>
              <span style="color: #6b7280; font-size: 12px;">(Hosted securely on Replit's platform)</span>
            </p>
          </div>
          
          <div style="background: #fef3c7; padding: 15px; border-radius: 8px; margin-top: 20px;">
            <p style="margin: 0; color: #92400e; font-size: 14px;">
              <strong>⏰ This invitation expires on ${expiresAt.toLocaleDateString()}</strong><br>
              Make sure to sign up before then to join the team.
            </p>
          </div>
        </div>
        
        <div style="text-align: center; color: #6b7280; font-size: 14px;">
          <p>PitchTrak - Comprehensive Baseball Team Management</p>
          <p>Track games, analyze performance, manage your team all in one place.</p>
        </div>
      </div>
    `;

    const textContent = `
You're invited to join ${teamName}!

${inviterName ? `${inviterName} has` : 'You have been'} invited you to join ${teamName} as a ${role.replace('_', ' ').toUpperCase()} member.

What's Next:
1. Visit: https://${process.env.REPLIT_DEV_DOMAIN}?invite=${invitationId}
2. Create your account (any email address is fine)
3. You'll automatically be added to ${teamName} upon registration

This invitation expires on ${expiresAt.toLocaleDateString()}

PitchTrak - Comprehensive Baseball Team Management
Track games, analyze performance, manage your team all in one place.
    `;

    // Use a verified sender email - this should be configured in Mailjet
    const senderEmail = process.env.MAILJET_VERIFIED_SENDER || 'noreply@example.com';
    const senderName = 'PitchTrak Team';
    
    console.log(`Attempting to send email from ${senderEmail} to ${to}`);
    
    const response = await mailjet.post('send', { version: 'v3.1' }).request({
      Messages: [
        {
          From: {
            Email: senderEmail,
            Name: senderName
          },
          To: [
            {
              Email: to
            }
          ],
          Subject: subject,
          TextPart: textContent,
          HTMLPart: htmlContent
        }
      ]
    });
    
    console.log('Mailjet response:', JSON.stringify(response.body, null, 2));
    return true;
  } catch (error) {
    console.error('Mailjet email error:', error);
    if (error.response) {
      console.error('Mailjet error response:', JSON.stringify(error.response.body, null, 2));
    }
    return false;
  }
}