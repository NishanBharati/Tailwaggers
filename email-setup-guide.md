# Email Verification Setup Guide

## Overview
This guide will help you set up a real email service for the email verification system in your Tail Waggers Pet Shop application.

## Supported Email Services
The application supports multiple email service providers:

1. **Gmail** (Recommended for personal use)
2. **SendGrid** (Good for production)
3. **Mailgun** (Good for production)
4. **Outlook/Office365** (Alternative option)

## Setup Instructions

### Step 1: Choose an Email Provider
Decide which email service you want to use. For personal testing, Gmail is the easiest option.

### Step 2: Set Up Your Credentials

#### For Gmail:
1. Use your Gmail account email address
2. Create an App Password (not your regular Gmail password):
   - Go to your Google Account settings: https://myaccount.google.com/
   - Go to Security > 2-Step Verification > App passwords
   - Create a new app password for "Mail" and "Other (Custom name)"
   - Use the generated 16-character password

#### For SendGrid:
1. Sign up for a SendGrid account: https://sendgrid.com/
2. Create an API Key with "Mail Send" permissions
3. Use "apikey" as the username and your API key as the password

#### For Mailgun:
1. Sign up for a Mailgun account: https://www.mailgun.com/
2. Verify your domain or use the sandbox domain for testing
3. Get your SMTP credentials from the dashboard

#### For Outlook/Office365:
1. Use your Outlook email address
2. Use your Outlook password or create an app password if you have 2FA enabled

### Step 3: Configure Environment Variables

1. Copy the `.env.example` file to a new file named `.env`:

```
cp .env.example .env
```

2. Edit the `.env` file with your chosen email service credentials:

```
# Select which email service to use
EMAIL_SERVICE=gmail  # Options: gmail, sendgrid, mailgun, outlook

# Site URL for verification links
SITE_URL=http://yourdomain.com  # Change to your actual domain or localhost URL

# From email address
EMAIL_FROM=noreply@tailwaggers.com  # Optional, defaults to your auth email

# Gmail Configuration
GMAIL_USER=your-email@gmail.com
GMAIL_PASS=your-app-password

# Other services...
```

3. Only fill in the credentials for your chosen email service.

### Step 4: Testing Your Email Configuration

1. After setting up your credentials, sign up for a new account on your website
2. You should receive a verification email at the address you provided
3. Check your email's spam/junk folder if you don't see it in your inbox

## Troubleshooting

### Common Issues:

1. **Email not sending**:
   - Check your credentials in the `.env` file
   - Make sure your email service allows SMTP access
   - For Gmail, ensure you're using an App Password if 2FA is enabled

2. **Emails going to spam**:
   - Use a proper "From" name and email
   - Avoid spam-triggering words in your email subject and content
   - Set up proper SPF and DKIM records if using a custom domain

3. **Error: "Username and Password not accepted"**:
   - Double-check your credentials
   - For Gmail, make sure you're using an App Password, not your regular password

## Security Considerations

1. Never commit your `.env` file to version control
2. Use environment variables in production environments
3. Regularly rotate your API keys and passwords
4. Use the least privileged access possible for your email service

## Additional Resources

- [Nodemailer Documentation](https://nodemailer.com/)
- [Gmail App Passwords](https://support.google.com/accounts/answer/185833)
- [SendGrid SMTP API](https://docs.sendgrid.com/for-developers/sending-email/api-getting-started)
- [Mailgun SMTP Documentation](https://documentation.mailgun.com/en/latest/user_manual.html#sending-via-smtp)
