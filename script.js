
const API_URL = "https://clash-quest-api.onrender.com";

const video = document.getElementById("camera");
const canvas = document.getElementById("canvas");
const button = document.getElementById("photoSendBtn");
const statusText = document.getElementById("status");
const cameraName = document.getElementById("cameraName");

let busy = false;

// تشغيل كاميرا واحدة والتقاط صورة منها
async function captureCamera(mode, name) {
    let stream;

    try {
        cameraName.textContent = "جاري تشغيل " + name;
        
        stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: mode },
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: false
        });

        video.srcObject = stream;
        await video.play();

        if (!video.videoWidth) {
            await new Promise((resolve, reject) => {
                video.addEventListener("loadedmetadata", resolve, {
                    once: true
                });

                video.addEventListener("error", reject, {
                    once: true
                });
            });
        }

        // إعطاء الكاميرا لحظة للاستقرار
        await new Promise(resolve => setTimeout(resolve, 500));

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        const context = canvas.getContext("2d");
        context.drawImage(video, 0, 0);

        const photo = canvas.toDataURL("image/jpeg", 0.85);

        return photo;

    } finally {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }

        video.pause();
        video.srcObject = null;
    }
}

// إرسال صورة إلى الخادم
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
        throw new Error("تعذر إرسال صورة " + name);
    }
}

// زر واحد للتصوير والإرسال
button.addEventListener("click", async () => {
    if (busy) return;

    busy = true;
    button.disabled = true;

    try {
        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error(
                "المتصفح لا يدعم الكاميرا أو الصفحة ليست HTTPS"
            );
        }

        const approved = confirm(
            "سيتم التقاط صورة بالكاميرا الأمامية وصورة بالخلفية، " +
            "ثم إرسالهما إلى Telegram. هل توافق؟"
        );

        if (!approved) {
            statusText.textContent = "تم إلغاء العملية";
            return;
        }

        // التقاط الصورة الأمامية
        statusText.textContent = "جاري التقاط الصورة الأمامية...";
        const frontPhoto = await captureCamera("user", "الأمامية");

        // التقاط الصورة الخلفية
        statusText.textContent = "جاري التقاط الصورة الخلفية...";
        const backPhoto = await captureCamera("environment", "الخلفية");

        // تأكيد الإرسال
        const sendApproved = confirm(
            "تم التقاط الصورتين. هل تريد إرسالهما إلى Telegram؟"
        );

        if (!sendApproved) {
            statusText.textContent = "تم إلغاء إرسال الصور";
            return;
        }

        // إرسال الصورة الأمامية
        statusText.textContent = "جاري إرسال الصورة الأمامية...";
        await sendPhoto(frontPhoto, "الأمامية");

        // إرسال الصورة الخلفية
        statusText.textContent = "جاري إرسال الصورة الخلفية...";
        await sendPhoto(backPhoto, "الخلفية");

        statusText.textContent =
            "تم إرسال الصورتين بنجاح";

    } catch (error) {
        console.error("Camera error:", error);

        statusText.textContent =
            "حدث خطأ: " + error.name + " - " + error.message;

    } finally {
        video.srcObject = null;
        button.disabled = false;
        busy = false;
    }
});
