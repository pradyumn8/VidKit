// Site-wide settings. Change `url` to your real domain before deploying —
// it is used for canonical tags, Open Graph and the sitemap.
export const SITE = {
  name: 'VidKit',
  url: 'https://example.com',
  tagline: 'Free video tools that run in your browser',
  description:
    'Compress, trim, convert and resize videos right in your browser. No uploads, no signup, no watermark — your files never leave your device.',
  // Sister sites shown in the footer under "More toolkits".
  moreToolkits: [
    { name: 'Image Toolkit', url: 'https://img-toolkits.netlify.app/', icon: 'image' },
    { name: 'PDF Toolkit', url: 'https://pdf-toolkiit.netlify.app/', icon: 'file' },
  ],
};

// FAQs shown on every tool page (after the page-specific ones).
export const COMMON_FAQS = [
  [
    'Are my videos uploaded to a server?',
    'No. Everything runs locally in your browser using FFmpeg compiled to WebAssembly. Your video is never uploaded, so it stays completely private.',
  ],
  [
    'Is it really free? Is there a watermark?',
    'Yes, it is free with no signup and no watermark. The output file is exactly what FFmpeg produces.',
  ],
  [
    'What is the maximum file size?',
    'We do not set a limit, but browsers cap WebAssembly memory at roughly 2 GB. Files up to about 1 GB work best on a desktop computer; phones have less memory and are slower.',
  ],
  [
    'Why is it slower than desktop software?',
    'The video engine runs inside your browser tab instead of on a powerful server. Short clips finish in seconds; long 1080p videos can take a few minutes. Keep the tab open until it finishes.',
  ],
  [
    'Which formats are supported?',
    'MP4, MOV, WebM, MKV, AVI, M4V, 3GP, FLV, WMV and most other common video formats. Output is MP4 (H.264 + AAC) unless the tool says otherwise, which plays everywhere.',
  ],
];

// One entry = one static landing page at /<slug>/.
// `tool` picks the engine (compress | mp3 | trim | gif | mute | resize),
// `preset` sets the defaults for that page's niche.
export const PAGES = [
  // ---------------------------------------------------------------- compress
  {
    slug: 'compress-video',
    tool: 'compress',
    preset: {},
    nav: 'Compress',
    group: 'Compress',
    card: 'Shrink any video to a target size or quality.',
    title: 'Compress Video Online — Free, Private, No Upload',
    description:
      'Reduce video file size in your browser. Pick a target size (8 MB, 25 MB…) or a quality level. No upload, no watermark, works with MP4, MOV, WebM.',
    h1: 'Compress Video',
    lead: 'Make any video smaller — choose an exact target size or a quality level. Runs entirely in your browser.',
    button: 'Compress video',
    sections: [
      [
        'Two ways to compress',
        '<strong>Target size</strong> calculates the exact bitrate needed so the file lands just under the limit you choose — ideal for Discord, WhatsApp or email. <strong>Quality</strong> keeps a constant visual quality and lets the size fall where it may — ideal when you just want a smaller file that still looks good.',
      ],
      [
        'How much smaller will my video get?',
        'Phone videos are recorded at very high bitrates, so they often shrink by 70–90% with little visible difference. Screen recordings and animations compress even better. If a video is very long and the target is very small, the resolution is lowered automatically so it still looks clean instead of blocky.',
      ],
    ],
    faqs: [
      [
        'Does compressing a video reduce quality?',
        'Some quality is always traded for size, but modern H.264 encoding hides most of it. The “High” quality setting is visually close to the original for most videos.',
      ],
    ],
    related: ['compress-video-to-8mb', 'compress-video-to-25mb', 'compress-video-for-whatsapp', 'change-video-resolution'],
  },
  {
    slug: 'compress-video-to-8mb',
    tool: 'compress',
    preset: { mode: 'size', targetMB: 8 },
    group: 'Compress',
    card: 'Fit under the classic 8 MB limit.',
    title: 'Compress Video to 8MB — Free Online, No Upload',
    description:
      'Compress any video to under 8 MB in your browser. Automatic bitrate and resolution so it fits the limit. No upload, no watermark.',
    h1: 'Compress Video to 8MB',
    lead: 'Get any clip under 8 MB in one click. We calculate the exact bitrate so it fits — your file never leaves your device.',
    button: 'Compress to 8MB',
    sections: [
      [
        'How we hit 8 MB exactly',
        'File size is simply bitrate × duration. We read your video’s length, work out the highest bitrate that still fits in 8 MB (with a small safety margin), and lower the resolution if needed so it stays sharp. If the result ever comes out a little too big, it is re-encoded automatically at a slightly lower bitrate.',
      ],
      [
        'Tips for the best quality at 8 MB',
        'Shorter is sharper: a 15-second clip at 8 MB looks great, while a 5-minute clip will be low resolution. Trim the part you need first with the <a href="/trim-video/">video trimmer</a>, and tick “Remove audio” if sound is not important — that frees up more bits for the picture.',
      ],
    ],
    faqs: [
      [
        'How long can a video be to fit in 8 MB?',
        'At decent 720p quality, about 30–40 seconds. Around 1–2 minutes is possible at lower resolution. Beyond roughly 15 minutes it can no longer fit at a watchable quality.',
      ],
    ],
    related: ['compress-video-to-10mb', 'compress-video-to-25mb', 'compress-video-for-discord', 'trim-video'],
  },
  {
    slug: 'compress-video-to-10mb',
    tool: 'compress',
    preset: { mode: 'size', targetMB: 10 },
    group: 'Compress',
    card: 'Fit under 10 MB for Discord and chat apps.',
    title: 'Compress Video to 10MB — Free, In Your Browser',
    description:
      'Shrink a video to under 10 MB without uploading it. Perfect for Discord’s 10 MB limit. Free, private, no watermark.',
    h1: 'Compress Video to 10MB',
    lead: 'Squeeze any video under 10 MB — the free upload limit on Discord and many chat apps.',
    button: 'Compress to 10MB',
    sections: [
      [
        'Why 10 MB?',
        'Discord’s free upload limit is 10 MB, and many forums, ticketing systems and chat tools use a similar cap. This page is preset so you can just drop your file and go.',
      ],
      [
        'Keeping it sharp',
        'For clips under a minute you will usually get 720p or even 1080p. For longer clips the resolution drops automatically so motion stays smooth instead of blocky.',
      ],
    ],
    faqs: [
      [
        'Will the video play on Discord?',
        'Yes. The output is a standard MP4 (H.264 video, AAC audio) which Discord previews and plays inline on desktop and mobile.',
      ],
    ],
    related: ['compress-video-for-discord', 'compress-video-to-8mb', 'compress-video-to-25mb', 'video-to-gif'],
  },
  {
    slug: 'compress-video-to-25mb',
    tool: 'compress',
    preset: { mode: 'size', targetMB: 25 },
    group: 'Compress',
    card: 'Fit under 25 MB for email and uploads.',
    title: 'Compress Video to 25MB — Free Online Video Compressor',
    description:
      'Compress video to under 25 MB in your browser — fits Gmail attachments and most upload forms. No upload, no signup, no watermark.',
    h1: 'Compress Video to 25MB',
    lead: 'Bring any video under 25 MB — the attachment limit for Gmail and many upload forms.',
    button: 'Compress to 25MB',
    sections: [
      [
        'Where 25 MB matters',
        'Gmail and Yahoo Mail cap attachments at 25 MB, and many job portals, school systems and support desks do the same. At 25 MB you can fit a couple of minutes of good-looking 720p video.',
      ],
      [
        'Exact sizing, automatically',
        'We measure the duration of your video and calculate the bitrate that lands just under 25 MB. If audio is not important, removing it gives the picture even more room.',
      ],
    ],
    faqs: [
      [
        'How many minutes of video fit in 25 MB?',
        'Roughly 1.5–2 minutes at 720p, 3–5 minutes at 480p. Very long videos are scaled down further so they still fit.',
      ],
    ],
    related: ['compress-video-for-email', 'compress-video-to-10mb', 'compress-video-to-50mb', 'trim-video'],
  },
  {
    slug: 'compress-video-to-50mb',
    tool: 'compress',
    preset: { mode: 'size', targetMB: 50 },
    group: 'Compress',
    card: 'Fit under 50 MB with high quality.',
    title: 'Compress Video to 50MB — Free, No Upload Needed',
    description:
      'Reduce a video to under 50 MB right in your browser while keeping high quality. No upload, no signup, no watermark.',
    h1: 'Compress Video to 50MB',
    lead: 'Get under 50 MB while keeping high quality — great for longer clips and sharp 1080p.',
    button: 'Compress to 50MB',
    sections: [
      [
        'High quality at 50 MB',
        '50 MB leaves plenty of room: around 3 minutes of full 1080p, or 6–8 minutes of 720p. Useful for Discord Nitro Basic, Slack, Telegram previews and LMS uploads.',
      ],
    ],
    faqs: [],
    related: ['compress-video-to-25mb', 'compress-video', 'change-video-resolution', 'trim-video'],
  },
  {
    slug: 'compress-video-for-whatsapp',
    tool: 'compress',
    preset: { mode: 'size', targetMB: 16 },
    group: 'Compress',
    card: 'Send long videos on WhatsApp (16 MB).',
    title: 'Compress Video for WhatsApp — Send Long Videos Free',
    description:
      'Compress videos to WhatsApp’s 16 MB limit so they send instantly, without WhatsApp’s blurry auto-compression. Free, private, in your browser.',
    h1: 'Compress Video for WhatsApp',
    lead: 'WhatsApp limits videos to 16 MB. Compress yours here first so it sends instantly — and looks better than WhatsApp’s own compression.',
    button: 'Compress for WhatsApp',
    sections: [
      [
        'WhatsApp’s video size limit',
        'WhatsApp lets you send videos up to 16 MB as normal media (roughly 90 seconds to 3 minutes depending on the phone). Anything bigger is refused or heavily compressed. Compressing here gives you control over how the quality is reduced.',
      ],
      [
        'Sending longer videos',
        'For long videos, trim them into parts with the <a href="/trim-video/">video trimmer</a> and compress each part. Or send the file as a document — which allows up to 2 GB but does not preview inline.',
      ],
    ],
    faqs: [
      [
        'Does this work on my phone?',
        'Yes — open this page in Chrome or Safari on your phone, pick the video, then share the result to WhatsApp. Large videos process faster on a computer.',
      ],
    ],
    related: ['compress-video-to-8mb', 'compress-video-for-email', 'trim-video', 'video-to-mp3'],
  },
  {
    slug: 'compress-video-for-email',
    tool: 'compress',
    preset: { mode: 'size', targetMB: 20 },
    group: 'Compress',
    card: 'Attach videos to Gmail and Outlook.',
    title: 'Compress Video for Email — Gmail & Outlook Size Limits',
    description:
      'Compress a video small enough to attach to an email (Gmail 25 MB, Outlook 20 MB). Free, private, runs in your browser — no upload.',
    h1: 'Compress Video for Email',
    lead: 'Make your video small enough to attach directly to an email — no Drive links needed. Preset to 20 MB so it works in Gmail and Outlook.',
    button: 'Compress for email',
    sections: [
      [
        'Email attachment limits',
        'Gmail and Yahoo allow 25 MB per email, Outlook.com and many company mail servers allow 20 MB. Email encoding adds about a third in overhead on some servers, so we default to 20 MB to be safe. Choose a different size from the menu if you need to.',
      ],
    ],
    faqs: [
      [
        'Why does my email still bounce?',
        'Some company mail servers have limits as low as 10 MB. Try the 10 MB option, or trim the video to just the part you need.',
      ],
    ],
    related: ['compress-video-to-25mb', 'compress-video-to-10mb', 'compress-video-for-whatsapp', 'trim-video'],
  },
  {
    slug: 'compress-video-for-discord',
    tool: 'compress',
    preset: { mode: 'size', targetMB: 10 },
    group: 'Compress',
    card: 'Beat Discord’s 10 MB upload limit.',
    title: 'Compress Video for Discord — Under 10MB, Free',
    description:
      'Compress clips under Discord’s 10 MB free upload limit, right in your browser. Keeps clips sharp, plays inline. No upload, no watermark.',
    h1: 'Compress Video for Discord',
    lead: 'Get gaming clips and recordings under Discord’s 10 MB limit so they upload and play inline — without Nitro.',
    button: 'Compress for Discord',
    sections: [
      [
        'Discord file size limits',
        'Free Discord accounts can upload files up to 10 MB. Nitro Basic raises that to 50 MB and Nitro to 500 MB. Pick the matching size from the menu if you have Nitro.',
      ],
      [
        'Best settings for game clips',
        'Fast-moving game footage needs more bitrate. Keep clips short (under ~30 seconds) for crisp 720p, or turn a highlight into a <a href="/video-to-gif/">GIF</a>.',
      ],
    ],
    faqs: [],
    related: ['compress-video-to-10mb', 'compress-video-to-8mb', 'compress-video-to-50mb', 'video-to-gif'],
  },

  // ---------------------------------------------------------------- convert
  {
    slug: 'video-to-mp3',
    tool: 'mp3',
    preset: { bitrate: 192 },
    nav: 'MP3',
    group: 'Convert',
    card: 'Extract the audio track as an MP3.',
    title: 'Video to MP3 Converter — Free, Private, No Upload',
    description:
      'Convert MP4, MOV, WebM and other videos to MP3 in your browser. Choose 128–320 kbps. No upload, no signup, no limits.',
    h1: 'Video to MP3',
    lead: 'Extract the audio from any video as a high-quality MP3. Your file is converted on your device — nothing is uploaded.',
    button: 'Convert to MP3',
    sections: [
      [
        'Which bitrate should I choose?',
        '<strong>128 kbps</strong> is fine for speech, podcasts and lectures. <strong>192 kbps</strong> is a great default for music. <strong>320 kbps</strong> is the highest MP3 quality — use it if the source audio is high quality.',
      ],
    ],
    faqs: [
      [
        'Can I convert a long video, like a 2-hour lecture?',
        'Yes. Audio conversion is much lighter than video work, so even long recordings convert quickly.',
      ],
    ],
    related: ['mute-video', 'trim-video', 'compress-video', 'video-to-gif'],
  },
  {
    slug: 'video-to-gif',
    tool: 'gif',
    preset: { fps: 12, width: 480, duration: 5 },
    nav: 'GIF',
    group: 'Convert',
    card: 'Turn a clip into a looping GIF.',
    title: 'Video to GIF Converter — High Quality, Free, No Upload',
    description:
      'Turn any part of a video into a high-quality animated GIF in your browser. Pick start, length, size and frame rate. No watermark.',
    h1: 'Video to GIF',
    lead: 'Turn any moment of a video into a crisp, looping GIF. Uses an optimised colour palette for clean results.',
    button: 'Make GIF',
    sections: [
      [
        'Keeping GIFs small',
        'GIF is an old format and gets large quickly. For sharing in chats, keep it under ~6 seconds, 480 px wide, at 10–12 fps. For smooth motion use 15–20 fps but a smaller width.',
      ],
      [
        'Why our GIFs look better',
        'We generate a custom 256-colour palette from your clip before converting, instead of using a generic one. That avoids the banding and speckled noise typical of quick converters.',
      ],
    ],
    faqs: [],
    related: ['trim-video', 'compress-video-to-8mb', 'video-to-mp3', 'compress-video-for-discord'],
  },
  {
    slug: 'change-video-resolution',
    tool: 'resize',
    preset: { height: 720 },
    nav: 'Resize',
    group: 'Convert',
    card: 'Change resolution to 1080p, 720p, 480p…',
    title: 'Change Video Resolution Online — Resize to 1080p, 720p, 480p',
    description:
      'Change the resolution of a video to 1080p, 720p, 480p or 360p in your browser. Keeps aspect ratio. Free, private, no upload.',
    h1: 'Change Video Resolution',
    lead: 'Resize a video to 1080p, 720p, 480p or lower — the aspect ratio is kept automatically. Works for portrait and landscape.',
    button: 'Resize video',
    sections: [
      [
        'Portrait and landscape',
        'The resolution refers to the shorter side of the picture, so a vertical phone video resized to “720p” becomes 720 × 1280 — not squashed.',
      ],
      [
        'Resizing also shrinks files',
        'Lowering the resolution is one of the most effective ways to reduce file size. If you need a specific size in MB, use the <a href="/compress-video/">video compressor</a> instead.',
      ],
    ],
    faqs: [],
    related: ['convert-video-to-720p', 'convert-video-to-480p', 'compress-video', 'mute-video'],
  },
  {
    slug: 'convert-video-to-720p',
    tool: 'resize',
    preset: { height: 720 },
    group: 'Convert',
    card: 'Downscale 4K or 1080p to 720p.',
    title: 'Convert Video to 720p — Free, In Your Browser',
    description:
      'Downscale 4K or 1080p video to 720p HD in your browser. Smaller files, same aspect ratio. No upload, no watermark.',
    h1: 'Convert Video to 720p',
    lead: 'Downscale 4K or 1080p footage to 720p HD — a fraction of the file size and still sharp on phones and laptops.',
    button: 'Convert to 720p',
    sections: [
      [
        'Why 720p?',
        '720p is the sweet spot for sharing: it looks sharp on phone screens and laptops, but a 720p file is typically 40–60% smaller than 1080p and 85% smaller than 4K.',
      ],
    ],
    faqs: [],
    related: ['change-video-resolution', 'convert-video-to-480p', 'compress-video', 'compress-video-to-25mb'],
  },
  {
    slug: 'convert-video-to-480p',
    tool: 'resize',
    preset: { height: 480 },
    group: 'Convert',
    card: 'Make videos tiny at 480p.',
    title: 'Convert Video to 480p — Reduce Resolution Free',
    description:
      'Reduce a video to 480p SD in your browser — ideal for slow connections and small file sizes. Free, private, no upload.',
    h1: 'Convert Video to 480p',
    lead: 'Reduce your video to 480p for tiny file sizes and smooth playback on slow connections.',
    button: 'Convert to 480p',
    sections: [
      [
        'When to use 480p',
        '480p is great for screen recordings with large text, talking-head videos, previews and anything that needs to load fast on mobile data.',
      ],
    ],
    faqs: [],
    related: ['change-video-resolution', 'convert-video-to-720p', 'compress-video-for-whatsapp', 'compress-video'],
  },

  // ---------------------------------------------------------------- edit
  {
    slug: 'trim-video',
    tool: 'trim',
    preset: {},
    nav: 'Trim',
    group: 'Edit',
    card: 'Cut out the part you need.',
    title: 'Trim Video Online — Cut Video Free, No Upload',
    description:
      'Trim or cut a video in your browser. Set start and end points from the player, keep original quality. No upload, no watermark.',
    h1: 'Trim Video',
    lead: 'Cut a video down to just the part you need. Set the start and end from the player — the fast mode keeps the original quality.',
    button: 'Trim video',
    sections: [
      [
        'Fast vs exact cuts',
        'The default <strong>fast mode</strong> copies the video without re-encoding, so it is almost instant and keeps the original quality — but cuts snap to the nearest keyframe, which can be up to a couple of seconds off. Tick <strong>Exact cut</strong> to re-encode for frame-accurate start and end points.',
      ],
    ],
    faqs: [
      [
        'Why does my trimmed video start slightly earlier?',
        'In fast mode, cuts start at the nearest keyframe before your chosen time. Turn on “Exact cut” for frame-accurate trimming.',
      ],
    ],
    related: ['compress-video', 'video-to-gif', 'mute-video', 'video-to-mp3'],
  },
  {
    slug: 'mute-video',
    tool: 'mute',
    preset: {},
    nav: 'Mute',
    group: 'Edit',
    card: 'Remove the audio track in seconds.',
    title: 'Mute Video — Remove Audio from Video Free, No Upload',
    description:
      'Remove the sound from any video in seconds, without re-encoding or losing quality. Runs in your browser — no upload.',
    h1: 'Mute Video',
    lead: 'Strip the audio track from a video in seconds. The picture is copied untouched, so there is zero quality loss.',
    button: 'Remove audio',
    sections: [
      [
        'Lossless and instant',
        'Muting does not re-encode the video — the picture stream is copied exactly as it is and only the audio track is dropped. That is why it is fast even for large files, and the result is usually slightly smaller.',
      ],
    ],
    faqs: [],
    related: ['video-to-mp3', 'compress-video', 'trim-video', 'video-to-gif'],
  },
];
