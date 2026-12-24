// Everything the castle says. Edit your details here.
// Projects: glow = display brightness, crop = [left, top, size] of the screenshot in shots/ (then run: node tools/shots.mjs).
window.CONTENT = {
  about: "Computer Science student at Newton School of Technology, Bengaluru (2025 to 2029). I like cloud infrastructure, data systems and developer tools.",
  projects: [
    { id: "motion", name: "Motion Via", text: "3D particles you command with your bare hands, through the webcam.", glow: 3.6, crop: [.2, .06, .8], live: "https://motion-via.vercel.app", code: "https://github.com/ShivanshhhG/Motion-Via" },
    { id: "boto", name: "Mini Boto", text: "A browser action game: city streets, a bike chase in acid rain, and a final boss.", glow: 1.7, crop: [.17, .14, .66], live: "https://mini-boto.vercel.app", code: "https://github.com/ShivanshhhG/MINI-BOTO" },
    { id: "task", name: "Taskflow", text: "A to-do list without the clutter.", glow: 1.7, crop: [.22, 0, .56], live: "https://to-do-advance-two.vercel.app", code: "https://github.com/ShivanshhhG/To-do-advance" },
    { id: "qr", name: "QR Generator", text: "Turn any text or link into a code you can download as a PNG.", glow: .5, crop: [.22, .02, .56], live: "https://qr-code-generator-gamma-bay.vercel.app", code: "https://github.com/ShivanshhhG/QR-Code-Generator" },
  ],
  source: [
    { id: "arrow", name: "Apache Arrow", text: "Stopped the Parquet reader from silently dropping rows after an empty page.", link: "https://github.com/apache/arrow/pull/54582" },
    { id: "kueue", name: "Kueue", text: "Fixed MultiKueue sync checks in the Kubernetes job queue.", link: "https://github.com/kubernetes-sigs/kueue/pull/20670" },
    { id: "polaris", name: "Apache Polaris", text: "Fixed pagination edge cases in federated catalogs.", link: "https://github.com/apache/polaris/pull/6276" },
    { id: "airflow", name: "Apache Airflow", text: "Fixed how negative durations are displayed.", link: "https://github.com/apache/airflow/pull/72774" },
    { id: "tambo", name: "TamboUI", text: "Added Kitty keyboard protocol support with rich key events.", link: "https://github.com/tamboui/tamboui/pull/592" },
  ],
  skills: ["Go", "Python", "Java", "C++", "JavaScript", "React", "Node.js", "Docker", "Kubernetes"],
  contact: { text: "I am open to software engineering internships. State your business.", email: "singaser78@gmail.com", linkedin: "https://www.linkedin.com/in/shivansh-goel-667193380/", github: "https://github.com/ShivanshhhG", merged: "https://github.com/search?q=author%3AShivanshhhG+is%3Apr+is%3Amerged&type=pullrequests" },
};
