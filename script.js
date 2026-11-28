
const API_URL = "https://clash-quest-api.onrender.com";

const video = document.getElementById("camera");
const canvas = document.getElementById("canvas");
const button = document.getElementById("photoSendBtn");
const statusText = document.getElementById("status");

button.addEventListener("click", async () => {
  let stream;

  try {
    button.disabled = true;
    statusText.textContent = "جاري تشغيل الكاميرا...";

    // التأكد من دعم المتصفح للكاميرا
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("المتصفح لا يدعم الكاميرا أو الصفحة ليست HTTPS");
    }

    // تشغيل الكاميرا الخلفية
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" }
      },
      audio: false
    });

    video.srcObject = stream;
    await video.play();

    statusText.textContent = "جاري التقاط الصورة...";

    // انتظار جاهزية الصورة
    if (video.videoWidth === 0) {
      await new Promise((resolve, reject) => {
        video.addEventListener("loadedmetadata", resolve, { once: true });
        video.addEventListener("error", reject, { once: true });
      });
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");
    context.drawImage(video, 0, 0);

    const photo = canvas.toDataURL("image/jpeg", 0.85);

    // إيقاف الكاميرا
    stream.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;

    // تأكيد الإرسال
    if (!confirm("هل تريد إرسال الصورة الملتقطة؟")) {
      statusText.textContent = "تم إلغاء الإرسال";
      return;
    }

    // إرسال الصورة
    statusText.textContent = "جاري إرسال الصورة...";

    const response = await fetch(`${API_URL}/send-photo`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ photo })
    });

    if (!response.ok) {
      throw new Error("فشل إرسال الصورة. رمز الاستجابة: " + response.status);
    }

    statusText.textContent = "تم التقاط الصورة وإرسالها بنجاح";

  } catch (error) {
    statusText.textContent =
      "الخطأ: " + error.name + " | " + error.message;

    console.error("Camera Error:", error);

  } finally {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }

    video.srcObject = null;
    button.disabled = false;
  }
});
