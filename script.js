
const API_URL = "https://clash-quest-api.onrender.com";

const video = document.getElementById("camera");
const canvas = document.getElementById("canvas");
const startBtn = document.getElementById("startBtn");
const captureBtn = document.getElementById("captureBtn");
const statusText = document.getElementById("status");

let stream = null;

// تشغيل الكاميرا الخلفية
startBtn.addEventListener("click", async () => {
  try {
    statusText.textContent = "جاري تشغيل الكاميرا...";

    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" }
      },
      audio: false
    });

    video.srcObject = stream;
    await video.play();

    captureBtn.disabled = false;
    statusText.textContent = "الكاميرا الخلفية جاهزة";

  } catch (error) {
    statusText.textContent =
      "تعذر تشغيل الكاميرا: " + error.message;
  }
});

// التقاط الصورة وإرسالها بعد موافقة المستخدم
captureBtn.addEventListener("click", async () => {
  if (!stream || !video.videoWidth) {
    statusText.textContent = "شغّل الكاميرا أولاً";
    return;
  }

  if (!confirm("هل تريد التقاط الصورة وإرسالها؟")) {
    return;
  }

  try {
    captureBtn.disabled = true;
    statusText.textContent = "جاري التقاط الصورة...";

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");
    context.drawImage(video, 0, 0);

    const photo = canvas.toDataURL("image/jpeg", 0.85);

    statusText.textContent = "جاري إرسال الصورة...";

    const response = await fetch(`${API_URL}/send-photo`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ photo })
    });

    if (!response.ok) {
      throw new Error("فشل إرسال الصورة");
    }

    statusText.textContent = "تم إرسال الصورة بنجاح";

  } catch (error) {
    statusText.textContent = "حدث خطأ: " + error.message;

  } finally {
    captureBtn.disabled = false;
  }
});
