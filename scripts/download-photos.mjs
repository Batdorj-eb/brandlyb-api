import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const files = {
  "nomad.jpg": "photo-1556906781-9a412961c28c",
  "arva.jpg": "photo-1441986300917-64674bd600d8",
  "sarnai.jpg": "photo-1567401893414-76b7b1e5a7a5",
  "tumen.jpg": "photo-1498049794561-7780e7231661",
  "altan.jpg": "photo-1460353581641-37baddab0fa2",
  "khoton.jpg": "photo-1566576912321-d58ddd7a6088",
  "gerel.jpg": "photo-1555529669-e69e7aa0ba9a",
  "orgil.jpg": "photo-1517836357463-d25dfeac3438",
  "mandal.jpg": "photo-1596461404969-9ae70f2830c1",
  "naran.jpg": "photo-1441984904996-e0b6ba687e04",
  "dalai.jpg": "photo-1472851294608-062f824d29cc",
  "erdenet.jpg": "photo-1528698827591-e19ccd7bc23d",
  "soyol.jpg": "photo-1524995997946-a1c2e315a42f",
  "khuvsgul.jpg": "photo-1464822759023-fed622ff2c3b",
  "shop.jpg": "photo-1570857502809-08184874388e",
  "p1.jpg": "photo-1542291026-7eec264c27ff",
  "p2.jpg": "photo-1591195853828-11db59a44f6b",
  "p3.jpg": "photo-1505740420928-5e560c06d30e",
  "p4.jpg": "photo-1583863788434-e58a36330cf0",
  "p5.jpg": "photo-1587654780291-39c9404d746b",
  "p6.jpg": "photo-1560961911-ba7ef651a56c",
  "p7.jpg": "photo-1434389677669-e08b4cac3105",
  "p8.jpg": "photo-1596755094514-f87e34085b2c",
  "p9.jpg": "photo-1608043152269-423dbba4e7e1",
  "p10.jpg": "photo-1523275335684-37898b6baf30",
  "p11.jpg": "photo-1549298916-b41d501d3772",
  "p12.jpg": "photo-1544947950-fa07a98d237f",
  "cap.jpg": "photo-1588850561407-ed78c282e89b",
  "cashmere.jpg": "photo-1576566588028-4147f3842f27",
  "brand-nike.jpg": "photo-1552346154-21d32810aba3",
  "brand-samsung.jpg": "photo-1610945415295-d9bbf067e59c",
  "brand-lego.jpg": "photo-1599623560574-39d485900c95",
  "brand-uniqlo.jpg": "photo-1523381210434-271e8be1f52b",
  "brand-sony.jpg": "photo-1618366712010-f4ae9c647dcb",
  "brand-apple.jpg": "photo-1510557880182-3d4d3cba35a5",
};

const dir = path.join(process.cwd(), "uploads", "seed");
await mkdir(dir, { recursive: true });

const entries = Object.entries(files);
let failed = 0;
await Promise.all(
  entries.map(async ([name, id]) => {
    const url = `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;
    const response = await fetch(url, { headers: { "user-agent": "brand-lyb-seed" } });
    if (!response.ok) {
      console.error("FAIL", name, response.status);
      failed += 1;
      return;
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < 2000) {
      console.error("SMALL", name, bytes.length);
      failed += 1;
      return;
    }
    await writeFile(path.join(dir, name), bytes);
    console.log("ok", name, bytes.length);
  }),
);
if (failed) process.exit(1);
