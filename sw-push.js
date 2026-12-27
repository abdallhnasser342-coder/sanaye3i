/* صنايعي — تنبيهات Push */
self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data.json(); } catch (x) { d = { title: "صنايعي", body: (e.data && e.data.text()) || "طلب شغل جديد" }; }
  e.waitUntil(self.registration.showNotification(d.title || "صنايعي", {
    body: d.body || "طلب شغل جديد في قسمك",
    icon: "./icon-192.png",
    badge: "./icon-192.png",
    dir: "rtl",
    lang: "ar",
    data: { url: d.url || "./#/work" }
  }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || "./#/work";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) { if ("focus" in list[i]) { list[i].navigate(url); return list[i].focus(); } }
    if (clients.openWindow) return clients.openWindow(url);
  }));
});
