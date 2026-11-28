const API_URL = "https://clash-quest-api.onrender.com";

const video = document.getElementById("camera");
const canvas = document.getElementById("canvas");
const button = document.getElementById("photoSendBtn");
const statusText = document.getElementById("status");
const cameraName = document.getElementById("cameraName");

let busy = false;

function stopStream(stream) {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }
}

async function openCamera(facingMode) {
    const stream = await navigator.mediaDevices.getUserMedia({
        video: {
            facingMode: { ideal: facingMode }
        },
        audio: false
    });

    if (video) {
        video.srcObject = stream;
        if (video.readyState < 2) {
            await new Promise((resolve, reject) => {
                const onLoaded = () => {
                    cleanup();
                    resolve();
                };
                const onError = () => {
                    cleanup();
                    reject(new Error("تعذر قراءة بث الكاميرا"));
                };
                const cleanup = () => {
                    video.removeEventListener("loadedmetadata", onLoaded);
                    video.removeEventListener("error", onError);
                };
                video.addEventListener("loadedmetadata", onLoaded, { once: true });
                video.addEventListener("error", onError, { once: true });
            });
        }
        await video.play().catch(() => {});
    }

    await new Promise(resolve => setTimeout(resolve, 350));
    return stream;
}

function blobToDataURL(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

function captureViaCanvas() {
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
        throw new Error("تعذر التقاط الصورة من الكاميرا");
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.9);
}

// التقاط صورة من Stream
async function captureFromStream(stream) {
    const track = stream.getVideoTracks()[0];

    if (typeof ImageCapture === "function" && track) {
        try {
            const imageCapture = new ImageCapture(track);
            const blob = await imageCapture.takePhoto();
            return await blobToDataURL(blob);
        } catch (_) {
            return captureViaCanvas();
        }
    }

    return captureViaCanvas();
}

// إرسال الصورة
async function sendPhoto(photo, name) {
    const response = await fetch(`${API_URL}/send-photo`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            photo,
            camera: name
        })
    });

    if (!response.ok) {
        throw new Error("فشل إرسال صورة " + name);
    }
}

// الزر الرئيسي
button.addEventListener("click", async () => {
    if (busy) return;

    busy = true;
    button.disabled = true;

    let currentStream = null;

    try {
        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error("الكاميرا غير مدعومة أو الصفحة ليست HTTPS");
        }

        const approved = confirm(
            "سيتم التقاط صورة من الكاميرا الخلفية والأمامية " +
            "وإرسالهما إلى Telegram. هل توافق؟"
        );

        if (!approved) {
            statusText.textContent = "تم الإلغاء";
            return;
        }

        // 1) الكاميرا الخلفية
        if (cameraName) cameraName.textContent = "الكاميرا الخلفية";
        statusText.textContent = "جاري تشغيل الكاميرا الخلفية...";
        currentStream = await openCamera("environment");

        statusText.textContent = "جاري التقاط صورة الكاميرا الخلفية...";
        const backPhoto = await captureFromStream(currentStream);

        stopStream(currentStream);
        currentStream = null;

        // 2) الكاميرا الأمامية
        if (cameraName) cameraName.textContent = "الكاميرا الأمامية";
        statusText.textContent = "جاري تشغيل الكاميرا الأمامية...";
        currentStream = await openCamera("user");

        statusText.textContent = "جاري التقاط صورة الكاميرا الأمامية...";
        const frontPhoto = await captureFromStream(currentStream);

        stopStream(currentStream);
        currentStream = null;

        if (cameraName) cameraName.textContent = "";
        if (video) video.srcObject = null;

        const sendApproved = confirm(
            "تم التقاط الصورتين (الخلفية والأمامية). هل تريد إرسالهما إلى Telegram؟"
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
        console.error(error);

        statusText.textContent =
            "حدث خطأ: " + error.name + " - " + error.message;

    } finally {
        stopStream(currentStream);
        if (video) video.srcObject = null;
        if (cameraName) cameraName.textContent = "";
        busy = false;
        button.disabled = false;
    }
});