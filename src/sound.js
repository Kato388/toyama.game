// Audio is created by the first button press. All distances here are metres.
export function soundscape() {
  let ctx, mix, exterior, outside, street, wheels, motor, pitch, pan, noise, engine, rpm, breeze
  let enabled = false, lastZ, lastTime, stride = 0, foot = 1

  function gain(output, value = 0) {
    const node = ctx.createGain()
    node.gain.value = value
    node.connect(output)
    return node
  }
  function filter(output, frequency, q, type = 'bandpass') {
    const node = ctx.createBiquadFilter()
    node.type = type
    node.frequency.value = frequency
    node.Q.value = q
    node.connect(output)
    return node
  }
  function start() {
    ctx = new AudioContext()
    mix = gain(ctx.destination, .47)
    exterior = gain(mix, 1)
    outside = filter(exterior, 4200, .63, 'lowpass')
    noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1

    const city = ctx.createBufferSource()
    city.buffer = noise
    city.loop = true
    city.connect(filter(gain(outside, .105), 195, .73))
    street = gain(outside)
    city.connect(filter(street, 830, .88))
    breeze=gain(mix)
    city.connect(filter(breeze,690,.58,'lowpass'))
    city.start()

    engine=gain(mix)
    const muffler=filter(engine,235,.54,'lowpass')
    rpm=ctx.createOscillator()
    rpm.type='triangle'
    rpm.frequency.value=54
    rpm.connect(muffler)
    rpm.start()

    pan = ctx.createStereoPanner()
    pan.connect(outside)
    wheels = gain(pan)
    city.connect(filter(wheels, 335, 1.15))
    motor = gain(pan)
    pitch = ctx.createOscillator()
    pitch.frequency.value = 87
    pitch.connect(motor)
    pitch.start()
    document.addEventListener('visibilitychange', () => {
      if (!enabled) return
      lastTime = undefined
      if (document.hidden) ctx.suspend()
      else ctx.resume()
    })
  }

  async function toggle() {
    if (!ctx) start()
    enabled = !enabled
    lastTime = undefined
    stride = 0
    if (enabled && !document.hidden) await ctx.resume()
    else await ctx.suspend()
    return enabled
  }

  // Each strike or shoe impact gets a short attack and an exponential tail.
  function ring(source, output, time, level, length) {
    const envelope = gain(output)
    envelope.gain.setValueAtTime(0, time)
    envelope.gain.linearRampToValueAtTime(level, time + .005)
    envelope.gain.exponentialRampToValueAtTime(.00001, time + length)
    source.connect(envelope)
    source.start(time)
    source.stop(time + length)
  }
  function bell(level) {
    for (const delay of [0, .285]) {
      for (const [hz, volume, decay] of [[715,.066,1.66],[1094,.038,1.22],[1922,.025,.63],[2806,.013,.27]]) {
        const note = ctx.createOscillator()
        note.frequency.value = hz
        ring(note, pan, ctx.currentTime + delay, volume * level, decay)
      }
    }
  }
  function step(indoors) {
    foot = -foot
    const now = ctx.currentTime
    const surface = indoors ? 2130 : 1350
    for (const [hz, level, delay] of [[168,1.13,0],[surface,.19,.045]]) {
      const hit = ctx.createBufferSource()
      hit.buffer = noise
      hit.playbackRate.value = 1 + foot * .046 + Math.random() * .07
      ring(hit, filter(mix, hz, 1.45), now + delay, level, indoors ? .39 : .28)
    }
  }

  function update({x,z,yaw=0,mode,car,y:altitude}, elapsed, distance, indoors, tramZ, tramX) {
    if (!enabled || ctx.state !== 'running' || document.hidden) return
    const dt = elapsed - lastTime
    const moving = dt > 0 && dt < 1
    const now = ctx.currentTime
    const set = (param, target) => param.setTargetAtTime(target, now, .15)
    const roadZ = 103.5
    const nearRoad = 1 / (1 + Math.hypot(z - roadZ, Math.max(0, Math.abs(x) - 225)) / 22)
    const airborne=mode==='flight'
    const speed=Math.abs(car?.speed??0)
    set(engine.gain,mode==='drive'?.037+Math.min(speed/18,1)*.047:0)
    set(rpm.frequency,53+Math.min(speed/19,1)*79)
    set(breeze.gain,airborne?.23+.06*Math.sin(elapsed*.73):0)
    set(exterior.gain,airborne?Math.max(.09,.7-(altitude||0)/180):indoors?.42:mode==='drive'?.48:1)
    set(outside.frequency, indoors ? 650 : 4200)
    set(street.gain, nearRoad * (.086 + .021 * Math.sin(elapsed * 1.35)))

    if (Number.isFinite(tramZ)) {
      const dx = tramX - x, dz = tramZ - z
      const range = Math.hypot(dx, dz)
      const speed = moving && Number.isFinite(lastZ)
        ? Math.min(1, Math.abs(tramZ - lastZ) / (dt * 8.5)) : 0
      const nearTram = 1 / (1 + (range / 22) ** 2)
      set(pan.pan, .77 * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / (range + 2))
      set(wheels.gain, nearTram * speed * .25)
      set(pitch.frequency, 82 + 64 * speed)
      set(motor.gain, nearTram * (.009 + speed * .019))
      if (moving && range < 105 && ((lastZ > 61 && tramZ <= 61) || (lastZ < -6 && tramZ >= -6))) {
        bell(Math.sqrt(nearTram))
      }
    }
    if (moving && distance > 0 && distance < 4) {
      stride += distance
      const length = distance / dt > 3.8 ? 1.25 : .79
      if (stride >= length) {
        stride %= length
        step(indoors)
      }
    }
    lastTime = elapsed
    lastZ = tramZ
  }

  return {toggle, update}
}
