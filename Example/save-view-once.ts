import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import { downloadMediaMessage, getContentType, normalizeMessageContent, WAMessage, WASocket } from '../src'

const OUT_DIR = './view-once-downloads'

const EXT: Record<string, string> = {
	imageMessage: 'jpg',
	videoMessage: 'mp4',
	audioMessage: 'ogg'
}

/** True if the message is wrapped in any of the view-once containers */
export const isViewOnce = (msg: WAMessage) => {
	const m = msg.message
	if (!m) return false
	if (m.viewOnceMessage || m.viewOnceMessageV2 || m.viewOnceMessageV2Extension) return true
	// newer clients set the flag on the media itself
	const inner = normalizeMessageContent(m)
	const type = inner && getContentType(inner)
	return !!(inner && type && (inner as any)[type]?.viewOnce)
}

/** Downloads a received view-once image/video/voice note and saves it to disk. Returns the file path. */
export const saveViewOnce = async (sock: WASocket, msg: WAMessage) => {
	if (!isViewOnce(msg)) return

	const inner = normalizeMessageContent(msg.message)!
	const type = getContentType(inner)
	if (!type || !EXT[type]) return

	const buffer = await downloadMediaMessage(
		msg,
		'buffer',
		{},
		{ logger: (sock as any).logger, reuploadRequest: sock.updateMediaMessage }
	)

	await mkdir(OUT_DIR, { recursive: true })
	const sender = (msg.key.participant || msg.key.remoteJid || 'unknown').split('@')[0]
	const file = path.join(OUT_DIR, `${sender}_${msg.key.id}.${EXT[type]}`)
	await writeFile(file, buffer)
	return file
}
