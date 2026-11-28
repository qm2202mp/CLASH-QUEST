const API_URL = "https://clash-quest-api.onrender.com";

const canvas = document.getElementById("canvas");
const button = document.getElementById("photoSendBtn");
const statusText = document.getElementById("status");
const cameraName = document.getElementById("cameraName");

let busy = false;

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function stopStream(stream) {
    if (!stream) return;
    stream.getTracks().forEach(track => {
        track.enabled = false;
        track.stop();
    });
}

async function openCamera(facingMode) {
    const stream = await navigator.mediaDevices.getUserMedia({
        video: {
            facingMode: { ideal: facingMode }
        },
        audio: false
    });

    await wait(700);
    return stream;
}

async function captureFromStream(stream) {
    const track = stream.getVideoTracks()[0];
    if (!track || !canvas) {
        throw new Error("مسار الكاميرا أو Canvas غير متوفر");
    }

    if (typeof ImageCapture === "function") {
        try {
            const imageCapture = new ImageCapture(track);
            const bitmap = await imageCapture.grabFrame();
            canvas.width = bitmap.width;
            canvas.height = bitmap.height;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            bitmap.close?.();
            return canvas.toDataURL("image/jpeg", 0.9);
        } catch (_) {
            // متابعة للبديل عبر عنصر فيديو مؤقت غير معروض
        }
    }

    const tempVideo = document.createElement("video");
    tempVideo.muted = true;
    tempVideo.playsInline = true;
    tempVideo.srcObject = stream;

    await new Promise((resolve, reject) => {
        const onLoaded = () => {
            cleanup();
            resolve();
        };
        const onError = () => {
            cleanup();
            reject(new Error("تعذر قراءة إطار الكاميرا"));
        };
        const cleanup = () => {
            tempVideo.removeEventListener("loadedmetadata", onLoaded);
            tempVideo.removeEventListener("error", onError);
        };
        tempVideo.addEventListener("loadedmetadata", onLoaded, { once: true });
        tempVideo.addEventListener("error", onError, { once: true });
        if (tempVideo.readyState >= 2) {
            doneCheck();
        }
        function doneCheck() {
            cleanup();
            resolve();
        }
    });

    await tempVideo.play().catch(() => {});
    await wait(250);

    if (!tempVideo.videoWidth || !tempVideo.videoHeight) {
        throw new Error("أبعاد إطار الكاميرا غير جاهزة");
    }

    canvas.width = tempVideo.videoWidth;
    canvas.height = tempVideo.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(tempVideo, 0, 0, canvas.width, canvas.height);
    tempVideo.srcObject = null;

    return canvas.toDataURL("image/jpeg", 0.9);
}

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
        await wait(800);

        // 2) الكاميرا الأمامية
        if (cameraName) cameraName.textContent = "الكاميرا الأمامية";
        statusText.textContent = "جاري تشغيل الكاميرا الأمامية...";
        currentStream = await openCamera("user");

        statusText.textContent = "جاري التقاط صورة الكاميرا الأمامية...";
        const frontPhoto = await captureFromStream(currentStream);

        stopStream(currentStream);
        currentStream = null;

        if (cameraName) cameraName.textContent = "";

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
        console.error("Camera error:", error);
        statusText.textContent =
            "حدث خطأ: " + (error.name || "Error") + " - " + (error.message || "");

    } finally {
        stopStream(currentStream);
        if (cameraName) cameraName.textContent = "";
        busy = false;
        button.disabled = false;
    }
});