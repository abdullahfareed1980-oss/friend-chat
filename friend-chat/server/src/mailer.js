import nodemailer from 'nodemailer';

/**
 * Configure Nodemailer transport.
 * Supports Gmail (via Google App Password) or custom SMTP server.
 */
export function createMailer(config = {}) {
  const host = process.env.SMTP_HOST || config.smtp?.host || config.smtpHost || 'smtp.gmail.com';
  const port = Number.parseInt(process.env.SMTP_PORT || config.smtp?.port || config.smtpPort || '465', 10);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;
  const user = process.env.GMAIL_USER || process.env.SMTP_USER || config.smtp?.user || config.smtpUser;
  const pass = process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || config.smtp?.pass || config.smtpPass;
  const fromEnv = process.env.SMTP_FROM || process.env.MAIL_FROM || config.smtp?.from || config.smtpFrom;

  // Ensure the sender name is always "Friend Chat"
  let from;
  if (fromEnv) {
    from = fromEnv.includes('<') && fromEnv.toLowerCase().includes('friend chat')
      ? fromEnv
      : `"Friend Chat" <${fromEnv.replace(/.*<([^>]+)>.*/, '$1')}>`;
  } else if (user) {
    from = `"Friend Chat" <${user}>`;
  } else {
    from = '"Friend Chat" <noreply@friendchat.local>';
  }

  const isPlaceholder = (val) =>
    !val ||
    val.includes('your-email@gmail.com') ||
    val.includes('xxxx-xxxx-xxxx-xxxx') ||
    val.trim() === '';

  const hasCredentials = user && pass && !isPlaceholder(user) && !isPlaceholder(pass);

  let transporter = null;
  if (hasCredentials) {
    const isGmail = host === 'smtp.gmail.com' || (user && user.endsWith('@gmail.com'));
    // Google App Passwords are 16 letters generated as 4x4 with spaces: "abcd efgh ijkl mnop". Remove spaces/hyphens:
    const cleanPass = isGmail ? String(pass).replace(/[\s-]/g, '').trim() : String(pass).trim();
    const cleanUser = String(user).trim();

    if (isGmail) {
      transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: cleanUser, pass: cleanPass },
      });
    } else {
      transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user: cleanUser, pass: cleanPass },
        tls: {
          rejectUnauthorized: process.env.NODE_ENV === 'production',
        },
      });
    }

    transporter.verify().then(() => {
      console.log(`[friend-chat mailer] Nodemailer SMTP connection verified successfully for ${cleanUser}`);
    }).catch((err) => {
      console.warn(`[friend-chat mailer] Warning: SMTP connection verification failed: ${err.message}`);
    });
  } else {
    console.log('[friend-chat mailer] No SMTP credentials configured. Running in DEV MODE (OTP printed to console).');
  }

  return {
    isConfigured: Boolean(transporter),

    async sendOtp({ toEmail, code, phone, expiresInMinutes = 10, reason = 'verification' }) {
      const isReset = reason === 'reset';
      const title = isReset ? 'Password Reset Code' : 'Verification Code';
      const subject = isReset
        ? `Friend Chat - Password Reset Code: ${code}`
        : `Your Friend Chat Verification Code: ${code}`;
      const text = isReset
        ? `Your Friend Chat password reset code is: ${code}\n\nValid for ${expiresInMinutes} minutes for phone ${phone}. Use this code to reset your Account Password. Do not share this code with anyone.`
        : `Your Friend Chat 2-Step Verification code is: ${code}\n\nValid for ${expiresInMinutes} minutes for phone ${phone}. Do not share this code with anyone.`;

      const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Friend Chat ${title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0b141a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #e9edef;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0b141a; padding: 40px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 480px; background-color: #111b21; border-radius: 16px; border: 1px solid #222e35; overflow: hidden; box-shadow: 0 8px 24px rgba(0,0,0,0.4);">
          <!-- Header -->
          <tr>
            <td style="padding: 32px 32px 20px 32px; text-align: center; background: linear-gradient(180deg, #1f2c34 0%, #111b21 100%); border-bottom: 1px solid #222e35;">
              <div style="display: inline-block; width: 54px; height: 54px; line-height: 54px; border-radius: 14px; background: #00a884; color: #ffffff; font-size: 28px; font-weight: bold; margin-bottom: 12px; text-align: center;">
                💬
              </div>
              <h1 style="margin: 0; font-size: 22px; font-weight: 700; color: #e9edef; letter-spacing: -0.5px;">Friend Chat</h1>
              <p style="margin: 6px 0 0 0; font-size: 13px; color: #8696a0;">Secure Self-Hosted Cloud Messaging &bull; WhatsApp Alternative</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 32px;">
              <h2 style="margin: 0 0 12px 0; font-size: 18px; font-weight: 600; color: #e9edef;">${title}</h2>
              <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.6; color: #aebac1;">
                ${isReset ? 'Use the one-time code below to reset your Two-Step Verification account password for:' : 'Use the one-time code below to verify your Gmail address and complete your Two-Step Verification for account:'}
                <strong style="color: #00a884; display: block; margin-top: 4px; font-size: 15px;">${phone}</strong>
              </p>

              <!-- Code Box -->
              <div style="background-color: #1f2c34; border: 1px dashed #00a884; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0;">
                <span style="font-family: 'Courier New', Courier, monospace; font-size: 36px; font-weight: 800; letter-spacing: 10px; color: #25d366; display: inline-block; padding-left: 10px;">
                  ${code}
                </span>
                <div style="font-size: 12px; color: #8696a0; margin-top: 8px;">
                  Expires in ${expiresInMinutes} minutes &bull; Single use only
                </div>
              </div>

              <!-- Security Warning -->
              <div style="background-color: #182229; border-left: 4px solid #f15c6d; border-radius: 6px; padding: 12px 16px; margin: 24px 0 12px 0;">
                <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #e9edef;">
                  <strong style="color: #f15c6d;">Security Warning:</strong> Never share this code with anyone. Friend Chat will never ask for your code outside the official application.
                </p>
              </div>

              <p style="margin: 20px 0 0 0; font-size: 12px; line-height: 1.5; color: #8696a0;">
                If you did not initiate this request, someone may have entered your phone number by mistake. You can safely ignore this email.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; background-color: #0c1317; text-align: center; border-top: 1px solid #1f2c34;">
              <p style="margin: 0; font-size: 11px; color: #667781;">
                &copy; Friend Chat &bull; 24/7 Cloud Ready &bull; Zero Manual Seeding
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `;

      if (transporter) {
        try {
          const info = await transporter.sendMail({
            from,
            to: toEmail,
            subject,
            text,
            html,
          });
          console.log(`[friend-chat mailer] OTP sent successfully to ${toEmail} (msgId: ${info.messageId})`);
          return { ok: true, sent: true, messageId: info.messageId };
        } catch (err) {
          console.error(`[friend-chat mailer] Failed to send email to ${toEmail}: ${err.message}`);
          return { ok: false, sent: false, error: err.message };
        }
      } else {
        // Dev Mode: Real SMTP credentials are not configured in .env yet.
        // Print the OTP prominently to the terminal so local development is never blocked!
        const line = '═'.repeat(60);
        console.log('');
        console.log(`  ╔${line}╗`);
        console.log(`  ║  [DEV MODE] FRIEND CHAT ONE-TIME OTP CODE                  ║`);
        console.log(`  ╠${line}╣`);
        console.log(`  ║                                                            ║`);
        console.log(`  ║            >>>>>     ${code.split('').join(' ')}     <<<<<             ║`);
        console.log(`  ║                                                            ║`);
        console.log(`  ║  Recipient: ${String(toEmail).padEnd(46)} ║`);
        console.log(`  ║  Phone:     ${String(phone).padEnd(46)} ║`);
        console.log(`  ║  Purpose:   ${String(title).padEnd(46)} ║`);
        console.log(`  ║  Valid for: ${String(expiresInMinutes).padEnd(2)} minutes (single use)                     ║`);
        console.log(`  ║                                                            ║`);
        console.log(`  ║  ℹ️  Real email NOT sent because SMTP is unconfigured.      ║`);
        console.log(`  ║     Set GMAIL_USER & GMAIL_APP_PASSWORD in .env           ║`);
        console.log(`  ║     to deliver real emails directly to Gmail inboxes.      ║`);
        console.log(`  ╚${line}╝`);
        console.log('');
        return { ok: true, sent: false, simulated: true, devCode: code };
      }
    },
  };
}
