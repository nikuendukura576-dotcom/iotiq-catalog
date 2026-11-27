// Warns one minute before the 15-minute idle timeout; any server request resets it.
const idle = document.body.dataset.idle;
if (idle) setTimeout(() => { document.getElementById('idle').hidden = false; }, (idle - 60) * 1000);
