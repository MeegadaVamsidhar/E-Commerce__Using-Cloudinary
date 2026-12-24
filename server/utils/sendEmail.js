const nodemailer = require('nodemailer');

const isEmailConfigured = () =>
  Boolean(
    process.env.SMTP_HOST &&
    Number.isInteger(Number(process.env.SMTP_PORT)) &&
    Number(process.env.SMTP_PORT) > 0 &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.FROM_NAME &&
    process.env.FROM_EMAIL,
  );

const sendEmail = async ({ to, subject, html }) => {
  if (!isEmailConfigured()) {
    throw new Error('Email delivery is not configured.');
  }
  const port = Number(process.env.SMTP_PORT);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const mailOptions = {
    from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
    to,
    subject,
    html,
  };

  const info = await transporter.sendMail(mailOptions);
  return info;
};

const orderConfirmationTemplate = (order, user) => `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
    <h2 style="color: #6366f1;">Order Confirmed! 🎉</h2>
    <p>Hi ${user.name},</p>
    <p>Your order <strong>#${order._id}</strong> has been placed successfully.</p>
    <h3>Order Summary</h3>
    <table style="width:100%; border-collapse:collapse;">
      ${order.orderItems
        .map(
          (item) => `
        <tr>
          <td style="padding:8px; border-bottom:1px solid #eee;">${item.name}</td>
          <td style="padding:8px; border-bottom:1px solid #eee;">x${item.quantity}</td>
          <td style="padding:8px; border-bottom:1px solid #eee;">₹${item.price}</td>
        </tr>
      `,
        )
        .join('')}
    </table>
    <p><strong>Total: ₹${order.totalPrice}</strong></p>
    <p>Thank you for shopping with us!</p>
  </div>
`;

module.exports = { sendEmail, orderConfirmationTemplate, isEmailConfigured };
