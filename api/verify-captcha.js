export default async function handler(req, res) {
  // Hanya izinkan metode POST
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const { token } = req.body;

  if (!token) {
    return res.status(400).json({ success: false, message: 'Token Captcha tidak ditemukan.' });
  }

  // Mengambil Secret Key dari environment variable Vercel
  const secretKey = process.env.TURNSTILE_SECRET_KEY;

  if (!secretKey) {
    console.error('TURNSTILE_SECRET_KEY belum diatur di Vercel Environment Variables.');
    return res.status(500).json({ success: false, message: 'Konfigurasi server belum lengkap.' });
  }

  try {
    // Verifikasi Token ke Server Cloudflare Turnstile
    const formData = new URLSearchParams();
    formData.append('secret', secretKey);
    formData.append('response', token);
    
    // Opsional: kirimkan IP user jika ada
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    if (clientIp) {
      formData.append('remoteip', clientIp);
    }

    const cloudflareRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    const outcome = await cloudflareRes.json();

    if (outcome.success) {
      return res.status(200).json({ success: true, message: 'Captcha berhasil diverifikasi.' });
    } else {
      return res.status(400).json({ 
        success: false, 
        message: 'Verifikasi Captcha gagal atau kadaluarsa.',
        errorCodes: outcome['error-codes'] 
      });
    }
  } catch (error) {
    console.error('Error saat verifikasi Turnstile:', error);
    return res.status(500).json({ success: false, message: 'Gagal terhubung ke server verifikasi Cloudflare.' });
  }
}
