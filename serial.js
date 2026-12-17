"use strict";

const byId = id => document.getElementById(id);
const screenBox = byId("screen");
const message = byId("message");
const payload = byId("payload");
const feedback = byId("feedback");
const serial = navigator.serial;
const supported = window.isSecureContext && Boolean(serial);
const hexTable = Array.from({length:256}, (_, i) => i.toString(16).padStart(2,"0").toUpperCase());
const endings = {"":"", CRLF:"\r\n", CR:"\r", LF:"\n"};
const encoder = new TextEncoder();
const records = [];
const maxBytes = 512 * 1024;
const maxRecords = 4096;
const maxVisibleBytes = 16384;
let storedBytes = 0;
let received = 0;
let sent = 0;
let clipped = false;
let paused = false;
let paintTimer = null;
let state = "idle";
let session = null;

function packet(text, format, ending) {
  const suffix = encoder.encode(endings[ending]);
  if (format === "text") return encoder.encode(text + endings[ending]);
  const bytes = [];
  for (const part of text.trim().split(/[\s,，]+/)) {
    if (!part) continue;
    const digits = part.replace(/^0x/i, "");
    if (!/^[\da-f]+$/i.test(digits) || digits.length % 2) {
      throw new Error("HEX 格式有误，每个字节需两位十六进制数，例如 55 AA 01。");
    }
    for (let i = 0; i < digits.length; i += 2) {
      bytes.push(parseInt(digits.slice(i, i+2), 16));
    }
  }
  return new Uint8Array([...bytes, ...suffix]);
}

function prepareSend() {
  let data;
  feedback.classList.remove("error");
  try {
    data = packet(payload.value, byId("format").value, byId("ending").value);
    const shortcut = /Mac/.test(navigator.platform) ? "⌘ + Enter" : "Ctrl + Enter";
    feedback.textContent = (data.length ? data.length + " B · " : "") + shortcut + " 发送";
  } catch (error) {
    feedback.classList.add("error");
    feedback.textContent = error.message;
  }
  byId("send").disabled = state !== "connected" || Boolean(session?.writing) || !data?.length;
  return data;
}

function changeState(next, label) {
  state = next;
  window.voltScope?.connection(next);
  byId("main").dataset.state = next;
  byId("status").textContent = label;
  byId("settings").disabled = next !== "idle";
  byId("link").disabled = !supported || next === "opening" || next === "closing";
  byId("link").textContent = {
    idle:"连接串口", opening:"连接中…", connected:"断开串口", closing:"断开中…"
  }[next];
  byId("tip").textContent = next === "connected" ? "已连接，等待数据…" : "连接设备后，收发数据会显示在这里";
  prepareSend();
}

function timeLabel(date) {
  return date.toTimeString().slice(0,8) + "." + String(date.getMilliseconds()).padStart(3,"0");
}

function remember(direction, bytes, format = "text") {
  if (!bytes.length) return;
  const time = new Date();
  if (direction === "RX") received += bytes.length;
  else sent += bytes.length;
  // Coalesce tiny serial reads to keep the retained buffer bounded at high baud rates.
  let block = records.at(-1);
  if (direction !== "RX" || block?.direction !== "RX" || block.owner !== session.id ||
      time - block.time > 80 || block.length + bytes.length > block.data.length) {
    const size = direction === "RX" ? Math.max(1024, bytes.length) : bytes.length;
    block = {direction, time, format, owner:session.id, data:new Uint8Array(size), length:0};
    records.push(block);
  }
  block.data.set(bytes, block.length);
  block.length += bytes.length;
  storedBytes += bytes.length;
  while (storedBytes > maxBytes || records.length > maxRecords) {
    storedBytes -= records.shift().length;
    clipped = true;
  }
  if (paintTimer === null) paintTimer = setTimeout(refresh, 80);
}

// Decode the original bytes again when the display format changes. A serial read
// can split one Chinese character or a CR/LF pair between two chunks.
function rows(start, mode) {
  const output = [];
  let owner;
  let decoder;
  let pending;
  let previousCR = false;
  function add(block, text) {
    output.push({time:timeLabel(block.time), direction:block.direction, text});
  }
  function finishLine() {
    if (pending) add(pending.block, pending.text);
    pending = null;
  }
  function endStream() {
    const tail = decoder?.decode();
    if (tail && pending) pending.text += tail;
    finishLine();
    previousCR = false;
  }
  for (let i = start; i < records.length; i++) {
    const block = records[i];
    const bytes = block.data.subarray(0, block.length);
    if (owner !== block.owner) {
      endStream();
      owner = block.owner;
      decoder = mode === "hex" ? null : new TextDecoder(mode);
    }
    if (mode === "hex" || block.format === "hex") {
      finishLine();
      for (let offset = 0; offset < bytes.length; offset += 32) {
        add(block, Array.from(bytes.subarray(offset, offset+32), b => hexTable[b]).join(" "));
      }
      continue;
    }
    if (block.direction === "TX") {
      finishLine();
      add(block, new TextDecoder().decode(bytes).replace(/(\r\n|\r|\n)$/, ""));
      continue;
    }
    const text = decoder.decode(bytes, {stream:true});
    for (const ch of text) {
      if (ch === "\n" && previousCR) {
        previousCR = false;
        continue;
      }
      previousCR = ch === "\r";
      if (!pending) pending = {block, text:""};
      if (previousCR || ch === "\n") finishLine();
      else {
        pending.text += ch;
        if (pending.text.length >= 1024) finishLine();
      }
    }
  }
  endStream();
  return output;
}

function refresh() {
  clearTimeout(paintTimer);
  paintTimer = null;
  byId("rx").textContent = received;
  byId("tx").textContent = sent;
  byId("export").disabled = byId("clear").disabled = !records.length;
  if (paused || screenBox.hidden) return;
  byId("empty").hidden = records.length > 0;
  let start = records.length;
  let size = 0;
  while (start > 0 && size < maxVisibleBytes) size += records[--start].length;
  const lines = rows(start, byId("display").value);
  const fragment = document.createDocumentFragment();
  for (const row of lines.slice(-350)) {
    const entry = document.createElement("div");
    entry.className = "record";
    if (byId("stamp").checked) {
      const time = document.createElement("time");
      time.textContent = row.time;
      entry.append(time);
    }
    const label = document.createElement("b");
    label.textContent = row.direction;
    label.className = row.direction.toLowerCase();
    const value = document.createElement("span");
    value.textContent = row.text;
    entry.append(label, value);
    fragment.append(entry);
  }
  byId("trim").textContent = clipped ? "缓冲区已轮换" : start || lines.length > 350 ? "仅显示最近记录" : "";
  const top = screenBox.scrollTop;
  byId("log").replaceChildren(fragment);
  screenBox.scrollTop = byId("follow").checked ? screenBox.scrollHeight : top;
}

function setPause(value) {
  paused = value;
  byId("pause").textContent = paused ? "继续显示" : "暂停显示";
  byId("pause").setAttribute("aria-pressed", String(paused));
  refresh();
}

byId("pause").onclick = () => setPause(!paused);
byId("clear").onclick = () => {
  records.length = 0;
  storedBytes = received = sent = 0;
  clipped = false;
  setPause(false);
};
for (const id of ["stamp","follow","display"]) byId(id).onchange = refresh;
byId("export").onclick = () => {
  const log = rows(0, byId("display").value).map(row =>
    (byId("stamp").checked ? row.time + "  " : "") + row.direction + "  " + row.text
  );
  const url = URL.createObjectURL(new Blob(["\uFEFF", log.join("\r\n")], {type:"text/plain;charset=utf-8"}));
  const download = document.createElement("a");
  download.href = url;
  download.download = "volt-serial-" + Date.now() + ".txt";
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

async function listen(current) {
  while (!current.closing && current.port.readable) {
    const reader = current.port.readable.getReader();
    current.reader = reader;
    try {
      while (!current.closing) {
        const {value, done} = await reader.read();
        if (done) return;
        if (value?.length && !current.closing) {
          remember("RX", value);
          window.voltScope?.receive(value);
        }
      }
    } catch (error) {
      if (current.closing) return;
      if (!current.port.readable || !["FramingError","ParityError","BufferOverrunError","BreakError"].includes(error.name)) {
        throw error;
      }
      message.textContent = "出现串口帧、校验或缓冲错误，已尝试继续接收。请核对串口参数。";
    } finally {
      reader.releaseLock();
      current.reader = null;
    }
  }
}

async function disconnect(current, reason = "") {
  if (!current || current !== session || current.closing) return;
  current.closing = true;
  changeState("closing","正在断开");
  message.textContent = reason;
  // Cancel pending I/O before closing. A device may have disappeared already.
  await Promise.allSettled([current.reader?.cancel(), current.writer?.abort()]);
  await Promise.allSettled([current.reading, current.writing]);
  try {
    await current.port.close();
  } catch (error) {
    if (!reason) message.textContent = "端口已失去响应，请重新连接设备。";
  } finally {
    session = null;
    changeState("idle", "未连接");
  }
}

async function connect() {
  if (!supported || state !== "idle" || !byId("speed").reportValidity()) return;
  const config = {
    baudRate: Number(byId("speed").value),
    dataBits: Number(byId("bits").value),
    parity: byId("parity").value,
    stopBits: Number(byId("stop").value),
    flowControl: byId("flow").value,
    bufferSize: 16384
  };
  message.textContent = "";
  changeState("opening","等待授权");
  let port;
  try {
    port = await serial.requestPort();
    changeState("opening","正在打开");
    await port.open(config);
  } catch (error) {
    changeState("idle","未连接");
    if (error.name === "NotFoundError" && !port) return;
    message.textContent = port
      ? "无法打开串口。请关闭占用端口的程序，核对波特率和设备驱动后重试。"
      : "浏览器未允许访问串口。请在独立窗口中打开本站并检查串口权限。";
    return;
  }
  const current = {id:Symbol(), port, closing:false, reader:null, writer:null, writing:null};
  session = current;
  changeState("connected","已连接");
  setPause(false);
  current.reading = listen(current);
  function ended() {
    if (!current.closing) void disconnect(current, "接收中断，请检查设备连接后重新打开串口。");
  }
  current.reading.then(ended, ended);
}

async function transmit(current, data, format) {
  if (!current.port.writable) throw new Error("串口不可写");
  const writer = current.port.writable.getWriter();
  current.writer = writer;
  try {
    await writer.write(data);
    remember("TX", data, format);
  } finally {
    writer.releaseLock();
    current.writer = null;
  }
}

byId("composer").onsubmit = async event => {
  event.preventDefault();
  const current = session;
  const data = prepareSend();
  if (!data?.length || state !== "connected" || current.writing) return;
  message.textContent = "";
  current.writing = transmit(current, data, byId("format").value);
  prepareSend();
  try {
    await current.writing;
  } catch (error) {
    if (!current.closing) void disconnect(current,"发送失败，请检查设备并重新连接。");
  } finally {
    current.writing = null;
    prepareSend();
  }
};
payload.oninput = prepareSend;
payload.onkeydown = event => {
  if (event.key === "Enter" && !event.isComposing && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    if (!byId("send").disabled) byId("composer").requestSubmit();
  }
};
byId("format").onchange = () => {
  payload.placeholder = byId("format").value === "hex" ? "输入十六进制字节，例如 55 AA 01…" : "输入要发送的文本，例如 AT…";
  prepareSend();
};
byId("ending").onchange = prepareSend;
byId("link").onclick = () => state === "connected" ? disconnect(session) : connect();
byId("help").onclick = () => byId("guide").showModal();
byId("close").onclick = () => byId("guide").close();
changeState("idle","未连接");
if (supported) {
  serial.addEventListener("disconnect", event => {
    if (session && event.target === session.port) {
      void disconnect(session,"设备已拔出，请重新接入后再连接。");
    }
  });
  window.addEventListener("pagehide", () => void disconnect(session));
} else {
  message.textContent = window.isSecureContext
    ? "当前浏览器不支持 Web Serial。请用电脑上的 Chrome 或 Edge 打开此页。"
    : "串口访问需要安全连接，请通过 HTTPS 打开此页。";
}
