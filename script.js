
const API_URL = "https://clash-quest-api.onrender.com";

const video = document.getElementById("camera");
const canvas = document.getElementById("canvas");
const button = document.getElementById("photoSendBtn");
const statusText = document.getElementById("status");
const cameraName = document.getElementById("cameraName");

let busy = false;

// تشغيل الكاميرتين معاً
async function startBothCameras() {
    const [frontResult, backResult] = await Promise.allSettled([
        navigator.mediaDevices.getUserMedia({
            video: { facingMode: { exact: "user" } },
            audio: false
        }),
        navigator.mediaDevices.getUserMedia({
            video: { facingMode: { exact: "environment" } },
            audio: false
        })
    ]);

    if (frontResult.status === "rejected" ||
        backResult.status === "rejected") {

        if (frontResult.status === "fulfilled") {
            frontResult.value.getTracks().forEach(t => t.stop());
        }

        if (backResult.status === "fulfilled") {
            backResult.value.getTracks().forEach(t => t.stop());
        }

        throw new Error(
            "تعذر تشغيل الكاميرتين معاً. " +
            "قد لا يسمح المتصفح باستخدامهما في الوقت نفسه."
        );
    }

    return {
        front: frontResult.value,
        back: backResult.value
    };
}

// التقاط صورة من Stream
async function captureFromStream(stream) {
    const track = stream.getVideoTracks()[0];

    const imageCapture = new ImageCapture(track);

    const blob = await imageCapture.takePhoto();

    return await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;

        reader.readAsDataURL(blob);
    });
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

    let streams = null;

    try {
        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error("الكاميرا غير مدعومة أو الصفحة ليست HTTPS");
        }

        const approved = confirm(
            "سيتم التقاط صورة من الكاميرا الأمامية والخلفية " +
            "وإرسالهما إلى Telegram. هل توافق؟"
        );

        if (!approved) return;

        statusText.textContent = "جاري تشغيل الكاميرتين...";

        streams = await startBothCameras();

        statusText.textContent = "جاري التقاط الصورتين...";

        const [frontPhoto, backPhoto] = await Promise.all([
            captureFromStream(streams.front),
            captureFromStream(streams.back)
        ]);

        // إيقاف الكاميرتين بعد التصوير
        Object.values(streams).forEach(stream => {
            stream.getTracks().forEach(track => track.stop());
        });

        streams = null;

        const sendApproved = confirm(
            "تم التقاط الصورتين. هل تريد إرسالهما إلى Telegram؟"
        );

        if (!sendApproved) {
            statusText.textContent = "تم إلغاء الإرسال";
            return;
        }

        statusText.textContent = "جاري إرسال الصورتين...";

        await sendPhoto(frontPhoto, "الأمامية");
        await sendPhoto(backPhoto, "الخلفية");

        statusText.textContent = "تم إرسال الصورتين بنجاح";

    } catch (error) {
        console.error(error);

        statusText.textContent =
            "حدث خطأ: " + error.name + " - " + error.message;

    } finally {
        if (streams) {
            Object.values(streams).forEach(stream => {
                stream.getTracks().forEach(track => track.stop());
            });
        }

        video.srcObject = null;
        busy = false;
        button.disabled = false;
    }
});
