const http = require('http');
const WebSocket = require('ws');

const PORT = process.env.PORT || 3000;
const DEEPGRAM_API_KEY = process.env.DEEPGRAM_API_KEY;

// Create HTTP server for health checks
const server = http.createServer((req, res) => {
    if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }));
    } else {
        res.writeHead(404);
        res.end('Not Found');
    }
});

// Create WebSocket server
const wss = new WebSocket.Server({ server });

wss.on('connection', (clientWs) => {
    console.log('[Client] New connection');

    let deepgramWs = null;
    let isClosing = false;

    // Connect to Deepgram
    const deepgramUrl = new URL('wss://api.deepgram.com/v1/listen');
    deepgramUrl.searchParams.set('model', 'nova-2');
    deepgramUrl.searchParams.set('language', 'ru');
    deepgramUrl.searchParams.set('punctuate', 'true');
    deepgramUrl.searchParams.set('smart_format', 'true');
    deepgramUrl.searchParams.set('interim_results', 'true');
    deepgramUrl.searchParams.set('endpointing', '300');
    deepgramUrl.searchParams.set('encoding', 'linear16');
    deepgramUrl.searchParams.set('sample_rate', '16000');
    deepgramUrl.searchParams.set('channels', '1');

    deepgramWs = new WebSocket(deepgramUrl.toString(), {
        headers: {
            'Authorization': `Token ${DEEPGRAM_API_KEY}`
        }
    });

    deepgramWs.on('open', () => {
        console.log('[Deepgram] Connected');
        clientWs.send(JSON.stringify({ type: 'connected' }));
    });

    deepgramWs.on('message', (data) => {
        try {
            const response = JSON.parse(data.toString());

            if (response.type === 'Results' && response.channel?.alternatives?.[0]) {
                const transcript = response.channel.alternatives[0].transcript;
                const isFinal = response.is_final;

                if (transcript) {
                    clientWs.send(JSON.stringify({
                        type: 'transcript',
                        transcript: transcript,
                        isFinal: isFinal
                    }));
                }
            }
        } catch (err) {
            console.error('[Deepgram] Parse error:', err.message);
        }
    });

    deepgramWs.on('error', (error) => {
        console.error('[Deepgram] Error:', error.message);
        clientWs.send(JSON.stringify({ type: 'error', message: 'Transcription service error' }));
    });

    deepgramWs.on('close', () => {
        console.log('[Deepgram] Disconnected');
        if (!isClosing) {
            clientWs.close();
        }
    });

    // Handle audio from client
    clientWs.on('message', (data) => {
        if (deepgramWs?.readyState === WebSocket.OPEN) {
            // Check if it's a control message
            try {
                const message = JSON.parse(data.toString());
                if (message.type === 'stop') {
                    // Send close stream message to Deepgram
                    deepgramWs.send(JSON.stringify({ type: 'CloseStream' }));
                    return;
                }
            } catch {
                // Not JSON, treat as audio data
            }

            // Forward audio to Deepgram
            deepgramWs.send(data);
        }
    });

    clientWs.on('close', () => {
        console.log('[Client] Disconnected');
        isClosing = true;
        if (deepgramWs?.readyState === WebSocket.OPEN) {
            deepgramWs.close();
        }
    });

    clientWs.on('error', (error) => {
        console.error('[Client] Error:', error.message);
    });
});

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    if (!DEEPGRAM_API_KEY) {
        console.warn('WARNING: DEEPGRAM_API_KEY environment variable not set!');
    }
});
