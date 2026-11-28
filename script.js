
const API_URL = "https://clash-quest-api.onrender.com";

const videoBack = document.getElementById("camera");
const videoFront = document.getElementById("cameraFront");
const canvas = document.getElementById("canvas");
const button = document.getElementById("photoSendBtn");
const statusText = document.getElementById("status");
const cameraName = document.getElementById("cameraName");

let busy = false;

function stopStream(stream) {
    if (!stream) return;

    stream.getTracks().forEach(track => track.stop());
}

async function waitForVideo(video, stream) {
    video.srcObject = stream;

    if (video.readyState < 2) {
        await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                cleanup();
                reject(new Error("انتهت مهلة تشغيل الكاميرا"));
            }, 10000);

            function cleanup() {
                clearTimeout(timeout);
                video.removeEventListener("loadeddata", ready);
                video.removeEventListener("error", failed);
            }

            function ready() {
                cleanup();
                resolve();
            }

            function failed() {
                cleanup();
                reject(new Error("تعذر تشغيل بث الكاميرا"));
            }

            video.addEventListener("loadeddata", ready, { once: true });
            video.addEventListener("error", failed, { once: true });
        });
    }

    await video.play();

    if (!video.videoWidth || !video.videoHeight) {
        throw new Error("بث الكاميرا غير جاهز");
    }
}

function capturePhoto(video) {
    if (!video.videoWidth || !video.videoHeight) {
        throw new Error("الكاميرا غير جاهزة للتصوير");
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");

    context.drawImage(
        video,
        0,
        0,
        canvas.width,
        canvas.height
    );

    return canvas.toDataURL("image/jpeg", 0.9);
}

async function sendPhoto(photo, name) {
    const response = await fetch(`${API_URL}/send-photo`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            photo: photo,
            camera: name
        })
    });

    if (!response.ok) {
        throw new Error("فشل إرسال صورة الكاميرا " + name);
    }
}

button.addEventListener("click", async () => {
    if (busy) return;

    busy = true;
    button.disabled = true;

    let backStream = null;
    let frontStream = null;

    try {
        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error("الكاميرا غير مدعومة أو الصفحة ليست HTTPS");
        }

        const approved = confirm(
            "سيتم تشغيل الكاميرتين الأمامية والخلفية والتقاط صورة منهما. هل توافق؟"
        );

        if (!approved) {
            statusText.textContent = "تم الإلغاء";
            return;
        }

        statusText.textContent = "جاري تشغيل الكاميرتين معًا...";

        // طلب تشغيل الكاميرتين في الوقت نفسه
        const results = await Promise.allSettled([
            navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: { ideal: "environment" }
                },
                audio: false
            }),

            navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: { ideal: "user" }
                },
                audio: false
            })
        ]);

        if (results[0].status === "fulfilled") {
            backStream = results[0].value;
        }

        if (results[1].status === "fulfilled") {
            frontStream = results[1].value;
        }

        if (!backStream || !frontStream) {
            throw new Error(
                "المتصفح أو الجهاز لم يسمح بتشغيل الكاميرتين معًا"
            );
        }

        // تجهيز بث الكاميرتين في الوقت نفسه
        await Promise.all([
            waitForVideo(videoBack, backStream),
            waitForVideo(videoFront, frontStream)
        ]);

        statusText.textContent = "جاري التقاط الصورتين...";

        // التقاط الصورتين مباشرة بعد جاهزية الكاميرتين
        const backPhoto = capturePhoto(videoBack);
        const frontPhoto = capturePhoto(videoFront);

        // إيقاف الكاميرتين بعد الالتقاط
        stopStream(backStream);
        stopStream(frontStream);

        backStream = null;
        frontStream = null;

        videoBack.srcObject = null;
        videoFront.srcObject = null;

        if (cameraName) {
            cameraName.textContent = "";
        }

        const sendApproved = confirm(
            "تم التقاط الصورتين. هل تريد إرسالهما إلى Telegram؟"
        );

        if (!sendApproved) {
            statusText.textContent = "تم إلغاء الإرسال";
            return;
        }

        statusText.textContent = "جاري إرسال الصورتين...";

        await sendPhoto(backPhoto, "الخلفية");
        await sendPhoto(frontPhoto, "الأمامية");

        statusText.textContent = "تم إرسال الصورتين بنجاح";

    } catch (error) {
        console.error("Camera error:", error);

        statusText.textContent =
            "حدث خطأ: " + error.message;

    } finally {
        stopStream(backStream);
        stopStream(frontStream);

        videoBack.srcObject = null;
        videoFront.srcObject = null;

        if (cameraName) {
            cameraName.textContent = "";
        }

        busy = false;
        button.disabled = false;
    }
});
