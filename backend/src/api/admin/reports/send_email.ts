import nodemailer from "nodemailer";
import fs from "fs/promises";
import path from "path";
import dotenv from "dotenv";

dotenv.config();

// --- Configuration ---
const smtpServer = process.env.SMTP_SERVER!;
const smtpPort = Number(process.env.SMTP_PORT!);
const abvEmail = process.env.EMAIL!;
const abvPassword = process.env.PASSWORD!;

console.log({
    smtpServer,
    smtpPort,
    abvEmail,
    abvPassword: abvPassword ? "***hidden***" : "MISSING"
});

/**
 * Sends an email to the user with a custom reason inserted into the HTML template.
 * @param toEmail Recipient email address
 * @param subject Email subject
 * @param templateName Name of the template file (e.g., 'warning.html', 'account_deletion.html')
 * @param reason Custom reason to insert into the template
 */
export async function sendEmail(
    toEmail: string,
    subject: string,
    templateName: "warning.html" | "account_deletion.html" | "email_verification.html",
    reason: string
): Promise<void> {
    // Load HTML template
    const templatePath = path.resolve(__dirname, "../../../templates", templateName);
    let htmlBody = await fs.readFile(templatePath, "utf-8");
    htmlBody = htmlBody.replace("<!-- CUSTOM REASON HERE -->", reason);

    htmlBody = htmlBody.replace(/<!-- VERIFICATION_LINK -->/g, reason); // for email_verification.html

    // Create transporter
    const transporter = nodemailer.createTransport({
        host: smtpServer,
        port: smtpPort,
        secure: true,
        auth: {
            user: abvEmail,
            pass: abvPassword,
        },
    });

    // Send email
    await transporter.sendMail({
        from: abvEmail,
        to: toEmail,
        subject,
        html: htmlBody,
    });
}

// --- Example usage ---
//
// (Uncomment to test)
// sendEmail(
//   "artixia@proton.me",
//   "Yaply Deletion: Account Violation",
//   "account_deletion.html",
//   "Violation of our community guidelines or terms of service."
// ).then(() => console.log("✅ Email sent")).catch(e => console.error("❌ Failed to send email:", e));