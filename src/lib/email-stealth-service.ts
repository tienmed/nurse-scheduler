import nodemailer from "nodemailer";
import { ImapFlow } from "imapflow";

/**
 * [QWEN3] Dịch vụ gửi Email cá nhân hóa qua tài khoản nghiepvu (SMTP_USER_NV)
 * và TỰ ĐỘNG XÓA NGAY bản sao lưu trong thư mục Đã gửi ([Gmail]/Sent Mail) & Thùng rác ([Gmail]/Trash)
 * ngay sau khi gửi thành công qua IMAP TLS (imap.gmail.com:993).
 */

export interface StealthEmailSendParams {
  to: string;
  subject: string;
  bodyText: string;
  senderDisplayName?: string;
}

export interface StealthEmailSendResult {
  sentOk: boolean;
  messageId: string;
  sentDeletedFromMailbox: boolean;
  mailboxPurgeNote: string;
  error?: string;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildCleanNaturalHtml(bodyText: string): string {
  const paragraphs = bodyText
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block
        .split("\n")
        .map((line) => escapeHtml(line))
        .join("<br />");
      return `<p style="margin:0 0 12px 0;line-height:1.65;color:#1e293b;font-size:14.5px;">${lines}</p>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body style="font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:#ffffff;margin:0;padding:16px 12px;">
  <div style="max-width:640px;margin:0 auto;">
    ${paragraphs}
  </div>
</body>
</html>`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function purgeSentMessageViaImap(params: {
  smtpUser: string;
  smtpPass: string;
  messageId: string;
}): Promise<{ deleted: boolean; note: string }> {
  const { smtpUser, smtpPass, messageId } = params;
  const imapHost = process.env.IMAP_HOST_NV || "imap.gmail.com";
  const imapPort = Number(process.env.IMAP_PORT_NV || 993);

  const cleanMsgId = messageId.trim();
  const strippedMsgId = cleanMsgId.replace(/^<|>$/g, "");

  const client = new ImapFlow({
    host: imapHost,
    port: imapPort,
    secure: true,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
    logger: false,
  });

  try {
    await client.connect();

    const mailboxes = await client.list();
    const sentBox =
      mailboxes.find((b) => b.specialUse === "\\Sent") ??
      mailboxes.find((b) => /sent/i.test(b.path));
    const trashBox =
      mailboxes.find((b) => b.specialUse === "\\Trash") ??
      mailboxes.find((b) => /trash|bin|thung rac/i.test(b.path));

    if (!sentBox) {
      return {
        deleted: false,
        note: "Không tìm thấy thư mục Đã gửi (Sent) trên hộp thư IMAP.",
      };
    }

    let foundUid: number | null = null;

    // Chờ Gmail lập chỉ mục bản sao vừa gửi (tối đa 3 lần thử)
    for (let attempt = 1; attempt <= 3; attempt++) {
      await sleep(attempt === 1 ? 1500 : 2000);
      const lock = await client.getMailboxLock(sentBox.path);
      try {
        let uids = await client.search({ header: { "message-id": cleanMsgId } }, { uid: true });
        if ((!uids || uids.length === 0) && strippedMsgId !== cleanMsgId) {
          uids = await client.search({ header: { "message-id": strippedMsgId } }, { uid: true });
        }
        if (uids && uids.length > 0) {
          foundUid = uids[uids.length - 1];
          if (trashBox) {
            await client.messageMove(String(foundUid), trashBox.path, { uid: true });
          } else {
            await client.messageDelete(String(foundUid), { uid: true });
          }
          break;
        }
      } finally {
        lock.release();
      }
    }

    if (!foundUid) {
      return {
        deleted: false,
        note: `Đã gửi thành công nhưng chưa tìm thấy Message-ID ${cleanMsgId} trong ${sentBox.path} sau 3 lần kiểm tra.`,
      };
    }

    // Dọn vĩnh viễn bản vừa chuyển trong Trash để không còn dấu vết
    if (trashBox) {
      await sleep(800);
      const trashLock = await client.getMailboxLock(trashBox.path);
      try {
        let trashUids = await client.search({ header: { "message-id": cleanMsgId } }, { uid: true });
        if ((!trashUids || trashUids.length === 0) && strippedMsgId !== cleanMsgId) {
          trashUids = await client.search({ header: { "message-id": strippedMsgId } }, { uid: true });
        }
        if (trashUids && trashUids.length > 0) {
          await client.messageDelete(trashUids.join(","), { uid: true });
        }
      } finally {
        trashLock.release();
      }
    }

    return {
      deleted: true,
      note: `Đã xóa sạch bản lưu khỏi ${sentBox.path}${trashBox ? ` và ${trashBox.path}` : ""} (Message-ID: ${cleanMsgId}).`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      deleted: false,
      note: `Không thể xóa tự động qua IMAP (${imapHost}:${imapPort}): ${msg}. Vui lòng kiểm tra đã bật IMAP trên tài khoản ${smtpUser} hoặc xóa tay trong Sent.`,
    };
  } finally {
    await client.logout().catch(() => {});
  }
}

export async function sendStealthEmailAndPurge(
  params: StealthEmailSendParams,
): Promise<StealthEmailSendResult> {
  const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const smtpUser = process.env.SMTP_USER_NV;
  const smtpPass = process.env.SMTP_PASS_NV;

  if (!smtpUser || !smtpPass) {
    return {
      sentOk: false,
      messageId: "",
      sentDeletedFromMailbox: false,
      mailboxPurgeNote: "",
      error: "Thiếu cấu hình SMTP_USER_NV hoặc SMTP_PASS_NV trong biến môi trường.",
    };
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  try {
    const fromLabel = params.senderDisplayName?.trim()
      ? `"${params.senderDisplayName.trim()}" <${smtpUser}>`
      : smtpUser;

    const info = await transporter.sendMail({
      from: fromLabel,
      to: params.to.trim(),
      subject: params.subject.trim(),
      text: params.bodyText,
      html: buildCleanNaturalHtml(params.bodyText),
    });

    const messageId = info.messageId || "";
    if (!messageId) {
      return {
        sentOk: true,
        messageId: "",
        sentDeletedFromMailbox: false,
        mailboxPurgeNote: "Đã gửi thành công nhưng SMTP không trả về Message-ID để xóa tự động trong Sent.",
      };
    }

    const purge = await purgeSentMessageViaImap({
      smtpUser,
      smtpPass,
      messageId,
    });

    return {
      sentOk: true,
      messageId,
      sentDeletedFromMailbox: purge.deleted,
      mailboxPurgeNote: purge.note,
    };
  } catch (err) {
    return {
      sentOk: false,
      messageId: "",
      sentDeletedFromMailbox: false,
      mailboxPurgeNote: "",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
