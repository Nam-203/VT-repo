export const TwoFactorSetup = (
  name: string,
  qrCodeUrl: string,
  setupUri: string,
  otp: string
): string => {
   console.log(qrCodeUrl);
   console.log(setupUri);
   console.log(otp);
   
  return `
  <!DOCTYPE HTML PUBLIC "-//W3C//DTD XHTML 1.0 Transitional //EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>2FA Setup</title>
<style type="text/css">
  body { font-family: 'Cabin', sans-serif; background-color: #f9f9f9; color: #000000; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; padding: 20px; }
  .content { background-color: #e5eaf5; padding: 30px; border-radius: 8px; }
  .code { font-size: 24px; font-weight: bold; margin: 10px 0; }
  .section { margin-top: 20px; }
  a.btn { display: inline-block; padding: 10px 20px; background-color: #0056b3; color: #ffffff; text-decoration: none; border-radius: 5px; margin-top: 10px; }
</style>
</head>
<body>
  <div class="container">
    <div class="content">
      <p>Hello ${name},</p>
      <p>You have requested to set up Two-Factor Authentication (2FA) for your account. Please follow the instructions below:</p>
      
      <div class="section">
        <h3>1. Scan the QR Code</h3>
        <p>Scan this QR code with your authenticator app (like Google Authenticator or Authy):</p>
        <img src="${qrCodeUrl}" alt="2FA QR Code" style="max-width: 200px; border: 1px solid #ccc; padding: 10px; background: #fff;" />
      </div>

      <div class="section">
        <h3>2. Or use the Setup Key</h3>
        <p>If you cannot scan the QR code, manually enter this secret key into your app:</p>
      </div>

      <div class="section">
        <h3>3. Or click the link (Mobile)</h3>
        <p>If you are on a mobile device with an authenticator app installed, you can tap the link below:</p>
        <a href="${setupUri}" class="btn">Open Authenticator App</a>
      </div>

      <div class="section">
        <h3>4. Verify Setup</h3>
        <p>To complete the setup, please provide the 6-digit code from your authenticator app AND the following OTP to the application:</p>
        <p class="code">OTP: ${otp}</p>
        <p><small>Note: This OTP is valid for the next 10 minutes.</small></p>
      </div>
      
      <p style="margin-top: 30px;">Thanks &amp; Regards<br/>Team</p>
    </div>
  </div>
</body>
</html>
  `;
};
