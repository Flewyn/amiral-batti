'use strict';
/* Bütün oyun motorlarının ortak araçları.
 *
 * Motor arayüzü (her oyun bunu uygular, sunucu oyunun ne olduğunu bilmez):
 *   create(n, opts, start) -> G      yeni oyun durumu
 *   turn(G)                -> [koltuk]  şu an hamle yapabilecekler
 *   act(G, koltuk, hamle)            hamleyi uygular, kural dışıysa Hata fırlatır
 *   view(G, koltuk)        -> nesne  SADECE o koltuğun görebilecekleri
 *   bot(G, koltuk, seviye) -> hamle  seviye 0 kolay, 1 orta, 2 zor
 *   step(G)                          G.pause süresi dolunca çağrılır (ör. eli toplama)
 * G.over = {win:[koltuk], text}; G.anim = istemci animasyonu için ek ms; G.pause = bekleme ms
 * Botlar yalnızca kendi elini ve masada açık olanı kullanır, kartlara bakmaz.
 */
const crypto = require('crypto');
class Hata extends Error {}
const need = (c, m) => { if (!c) throw new Hata(m); };
const rnd = (n) => crypto.randomInt(n);
const pick = (a) => a[rnd(a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const range = (n) => Array.from({ length: n }, (_, i) => i);
const isInt = (x, a, b) => Number.isInteger(x) && x >= a && x < b;
module.exports = { Hata, need, rnd, pick, shuffle, range, isInt };
