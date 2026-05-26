// PERHATIKAN: Kita membuang 'extends DurableObject' dan import 'cloudflare:workers'
export class UpdatesDurableObject {
    controllers: Set<ReadableStreamDefaultController>;

    // Constructor standar Durable Object
    constructor(state: DurableObjectState, env: Env) {
        this.controllers = new Set();
    }

    async fetch(request: Request): Promise<Response> {
        // JALUR 1: Layar TV meminta koneksi (GET)
        if (request.method === "GET") {
            const encoder = new TextEncoder();
            const stream = new ReadableStream({
                start: (controller) => {
                    this.controllers.add(controller);
                    controller.enqueue(encoder.encode("data: " + JSON.stringify({ type: "connected" }) + "\n\n"));
                },
                cancel: (controller) => {
                    this.controllers.delete(controller);
                }
            });

            return new Response(stream, {
                headers: {
                    "Content-Type": "text/event-stream",
                    "Cache-Control": "no-cache",
                    "Connection": "keep-alive",
                    "Access-Control-Allow-Origin": "*",
                },
            });
        }

        // JALUR 2: Qwik CMS mengirim data pembaruan (POST)
        if (request.method === "POST") {
            try {
                const data = await request.json() as { type: string };
                const encoder = new TextEncoder();
                const message = `data: ${JSON.stringify({ type: data.type })}\n\n`;

                for (const controller of this.controllers) {
                    try {
                        controller.enqueue(encoder.encode(message));
                    } catch {
                        this.controllers.delete(controller);
                    }
                }
                return new Response("Broadcast Success", { status: 200 });
            } catch {
                return new Response("Broadcast Failed", { status: 500 });
            }
        }

        return new Response("Not Found", { status: 404 });
    }
}

// Handler utama untuk menerima request masuk
export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        // Buat ID ruangan khusus untuk masjid
        const id = env.UPDATES_DO.idFromName("baiturrahim-room");
        
        // Dapatkan akses/stub ke ruang tersebut
        const stub = env.UPDATES_DO.get(id);
        
        // Teruskan request-nya
        return stub.fetch(request);
    },
};