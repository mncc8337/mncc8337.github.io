const transparent_background_checkbox = document.getElementById("transparent-background-checkbox")
const no_source_image_checkbox = document.getElementById("no-source-image-checkbox")

const config_field = document.getElementById("config-field")
const screen_list = document.getElementById("screen-list")

const canvas = document.getElementById("canvas")
const ctx = canvas.getContext("2d")

var image = new Image()
const image_canvas = document.getElementById("image-canvas")
const image_ctx = image_canvas.getContext("2d")

var image_reader = new FileReader()
image_reader.onload = re => {
    image.src = re.target.result
    no_source_image_checkbox.checked = false
}

let screen_controls = []
let image_scale = 1.0

function hash() {
    return 'xxxxxxxx'
    .replace(/[xy]/g, function (c) {
        const r = Math.random() * 16 | 0, 
            v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

function rgb2cmyk(r, g, b) {
    let k = 1 - Math.max(r, g, b)
    let c = 0
    let m = 0
    let y = 0

    if(k > 0) {
        c = (1 - r - k) / (1 - k)
        m = (1 - g - k) / (1 - k)
        y = (1 - b - k) / (1 - k)
    }

    return [c, m, y, k]
}

function rgb2cmy(r, g, b) {
    let c = 1 - r
    let m = 1 - g
    let y = 1 - b

    return [c, m, y]
}

class Screen {
    constructor(fill) {
        this.enable = true
        this.fill = fill
        this.offset_x = 0
        this.offset_y = 0
        this.angle = 0
        this.radius = 10
        this.spacing = 20
        this.controls = null
    }

    draw(ctx, image_data, image_scale) {
        const cos = Math.cos(this.angle);
        const sin = Math.sin(this.angle);

        ctx.beginPath()
        ctx.fillStyle = this.fill

        // dots  = side / spacing + 1
        // use side = sqrt(width**2 + height**2) because the screen, when rotated
        // around the canvas center, should cover all of it.
        const dots_per_line = Math.sqrt(canvas.width ** 2 + canvas.height ** 2) / this.spacing + 1
        const half_dpl = dots_per_line / 2;

        // let dir_x = (1, 0) rotates by screen.angle
        //     dir_x = (cos, sin)
        // let dir_y = (0, 1) rotates by screen.angle
        //     dir_y = (-sin, cos)

        for(var row = -half_dpl; row <= half_dpl; row++) {
            for(var col = -half_dpl; col <= half_dpl; col++) {
                // current position is
                // dir = dir_x * col * spacing + dir_y * row * spacing
                // dir.x = cos * col * spacing - sin * row * spacing
                //       = spacing * (cos * col - sin * row)
                // dir.y = sin * col * spacing + cos * row * spacing
                //       = spacing * (sin * col + cos * row)

                // adds half dimension to offset the coords to the center
                // so that the coords is rotated around it instead of (0, 0)
                let x = this.spacing * (cos * col - sin * row) + this.offset_x + ctx.canvas.width / 2
                let y = this.spacing * (sin * col + cos * row) + this.offset_y + ctx.canvas.height / 2

                let dot_radius = this.radius

                if(image_data) {
                    const diameter = this.radius * 2

                    let red = 0
                    let green = 0
                    let blue = 0
                    let pixel_num = 0

                    const sx = Math.max(0, Math.min(ctx.canvas.width - diameter, Math.floor(x - this.radius)));
                    const sy = Math.max(0, Math.min(ctx.canvas.height - diameter, Math.floor(y - this.radius)));

                    for(var dx = sx; dx < sx + diameter && dx < ctx.canvas.width; dx += 1) {
                        for(var dy = sy; dy < sy + diameter && dy < ctx.canvas.height; dy += 1) {
                            let ix = Math.floor(dx / image_scale)
                            let iy = Math.floor(dy / image_scale)
                            const data_idx = 4 * (image_canvas.width * iy + ix)
                            red += image_data[data_idx + 0]
                            green += image_data[data_idx + 1]
                            blue += image_data[data_idx + 2]
                            pixel_num += 1
                        }
                    }

                    // average and normalize
                    red /= pixel_num * 255
                    green /= pixel_num * 255
                    blue /= pixel_num * 255

                    let percentage = 0

                    const [cyan, magenta, yellow, key] = rgb2cmyk(red, green, blue)

                    if(this.fill == "#00ffff") {
                        percentage = cyan
                    } else if(this.fill == "#ff00ff") {
                        percentage = magenta
                    } else if(this.fill == "#ffff00") {
                        percentage = yellow
                    } else if(this.fill == "#000000") {
                        percentage = key
                    }

                    // area = pi * radius ** 2
                    // so to set the area to cover percentage %
                    // we multiply the radius by sqrt(percentage)
                    dot_radius *= Math.sqrt(percentage)
                }

                ctx.moveTo(x, y)
                ctx.arc(x, y, dot_radius, 0, 2 * Math.PI)
            }
        }

        ctx.fill()
        ctx.closePath()
    }
}

class ScreenControls {
    constructor(label, screen, callback) {
        this.label = label
        this.screen = screen
        this.callback = callback
        this.create_controls()
    }

    create_controls() {
        this.controls = document.createElement("fieldset")
        this.controls.style = "display: inline-block"

        let legend = document.createElement("legend")
        legend.innerHTML = this.label
        this.controls.appendChild(legend)

        function create_slider(controls, label_str, min, max, value, step) {
            let hashn = hash()

            let slider = document.createElement("input");
            slider.type = "range"
            slider.min = min
            slider.max = max
            slider.value = value
            slider.step = step
            slider.id = hashn

            let label = document.createElement("label");
            label.innerHTML = label_str
            label.htmlFor = hashn

            let value_label = document.createElement("label");
            value_label.innerHTML = value
            value_label.htmlFor = hashn

            slider.set_value = (value) => {
                slider.value = value
                value_label.innerHTML= value
            }

            slider.oninput = () => {
                slider.set_value(slider.value)
            }
            slider.onchange = slider.oninput

            let container = document.createElement("div")
            container.appendChild(label)
            container.appendChild(slider)
            container.appendChild(value_label)

            controls.appendChild(container)
            return slider
        }

        function create_checkbox(controls, label_str, default_val) {
            let hashn = hash()

            let checkbox = document.createElement("input");
            checkbox.type = "checkbox"
            checkbox.id = hashn
            checkbox.checked = default_val

            let label = document.createElement("label");
            label.innerHTML = label_str
            label.htmlFor = hashn

            let container = document.createElement("div")
            container.appendChild(checkbox)
            container.appendChild(label)
            controls.appendChild(container)
            return checkbox
        }

        this.enable = create_checkbox(this.controls, "enable", true)
        this.enable.onchange = () => {
            this.set_enable(this.enable.checked)
        }

        this.offset_x = create_slider(this.controls, "offset x", -100, 100, 0, 0.1);
        this.offset_x.oninput = () => {
            this.set_offset_x(parseFloat(this.offset_x.value))
        }
        this.offset_x.onchange = this.offset_x.oninput

        this.offset_y = create_slider(this.controls, "offset y", -100, 100, 0, 0.1);
        this.offset_y.oninput = () => {
            this.set_offset_y(parseFloat(this.offset_y.value))
        }
        this.offset_y.onchange = this.offset_y.oninput

        this.angle = create_slider(this.controls, "angle", 0.0, 90.0, 0.0, 0.1);
        this.angle.oninput = () => {
            this.set_angle(parseFloat(this.angle.value) / 180.0 * Math.PI)
        }
        this.angle.onchange = this.angle.oninput

        this.radius = create_slider(this.controls, "max radius", 1, 10, 10, 0.1);
        this.radius.oninput = () => {
            this.set_radius(parseFloat(this.radius.value))
        }
        this.radius.onchange = this.radius.oninput

        this.spacing = create_slider(this.controls, "spacing", 2, 100, 20, 0.1);
        this.spacing.oninput = () => {
            let spacing = parseFloat(this.spacing.value)
            this.offset_x.max = spacing
            this.offset_x.min = -spacing
            this.offset_y.max = spacing
            this.offset_y.min = -spacing
            this.radius.max = spacing / 2
            this.set_spacing(spacing)
        }
        this.spacing.onchange = this.spacing.oninput
    }

    set_enable(enable) {
        this.screen.enable = enable
        this.enable.checked = enable
        this.callback()
    }

    set_offset_x(offset_x) {
        this.screen.offset_x = offset_x
        this.offset_x.set_value(offset_x)
        this.callback()
    }

    set_offset_y(offset_y) {
        this.screen.offset_y = offset_y
        this.offset_y.set_value(offset_y)
        this.callback()
    }

    set_angle(angle) {
        this.screen.angle = angle
        this.angle.set_value(angle * 180.0 / Math.PI)
        this.callback()
    }

    set_radius(radius) {
        this.screen.radius = radius
        this.radius.set_value(radius)
        this.callback()
    }

    set_spacing(spacing) {
        this.screen.spacing = spacing
        this.spacing.set_value(spacing)

        if(this.screen.radius > spacing / 2) {
            this.set_radius(spacing / 2)
        }

        if(this.screen.offset_x > spacing) {
            this.set_offset_x(spacing)
        }
        if(this.screen.offset_x < -spacing) {
            this.set_offset_x(-spacing)
        }

        if(this.screen.offset_y > spacing) {
            this.set_offset_y(spacing)
        }
        if(this.screen.offset_y < -spacing) {
            this.set_offset_y(-spacing)
        }

        this.callback()
    }
}

function redraw_all() {
    ctx.reset()

    if(!transparent_background_checkbox.checked) {
        ctx.fillStyle = "#ffffff"
        ctx.fillRect(0, 0, canvas.width, canvas.height)
    }

    ctx.globalCompositeOperation = "multiply"

    let image_data = null
    if(!no_source_image_checkbox.checked) {
        image_data = image_ctx.getImageData(
            0,
            0,
            image_canvas.width,
            image_canvas.height
        ).data
    }

    for(const controls of screen_controls) {
        if(!controls.screen.enable) continue
        controls.screen.draw(ctx, image_data, image_scale)
    }
}

function create_screen(label, fill) {
    let screen = new Screen(fill)
    let controls = new ScreenControls(label, screen, redraw_all)
    screen_controls.push(controls)
    return controls
}

function set_config_field(controls) {
    // clear children
    while(config_field.firstChild)
        config_field.removeChild(config_field.lastChild);

    config_field.appendChild(controls)
}

function build_screen_list() {
    for(const controls of screen_controls) {
        let container = document.createElement("div")

        let hashn = hash()

        let field = document.createElement("input")
        field.type = "radio"
        field.name = "screen-select"
        field.id = hashn

        let label = document.createElement("label")
        label.innerHTML = controls.label
        label.htmlFor = hashn

        field.onchange = () => {
            set_config_field(controls.controls)
        }

        container.appendChild(field)
        container.appendChild(label)
        screen_list.appendChild(container)
    }
}

transparent_background_checkbox.onchange = redraw_all

no_source_image_checkbox.onchange = redraw_all

image.onload = () => {
    image_canvas.width = image.width
    image_canvas.height = image.height
    canvas.width = image.width * image_scale
    canvas.height = image.height * image_scale

    image_ctx.reset()
    image_ctx.drawImage(image, 0, 0, image.width, image.height);

    redraw_all();
}

document.getElementById("file-picker-button").onchange = e => {
    var file = e.target.files[0]
    image_reader.readAsDataURL(file)
}

// Source - https://stackoverflow.com/a/51586232
// Posted by Emanuel
// Retrieved 2026-12-24, License - CC BY-SA 4.0
document.onpaste = event => {
    var items = (event.clipboardData || event.originalEvent.clipboardData).items;
    for(index in items) {
        var item = items[index];
        if(item.kind === 'file') {
            var blob = item.getAsFile();
            image_reader.readAsDataURL(blob);
        }
    }
}

const image_scale_slider = document.getElementById("image-scale-slider")
const image_scale_slider_value = document.getElementById("image-scale-slider-value")
image_scale_slider.oninput = () => {
    image_scale_slider_value.innerHTML = image_scale_slider.value
}
image_scale_slider.onchange = () => {
    image_scale = parseFloat(image_scale_slider.value)
    canvas.width = image_canvas.width * image_scale
    canvas.height = image_canvas.height * image_scale
    redraw_all()
}

document.getElementById("randomize-angles-button").onclick = () => {
    for(let controls of screen_controls) {
        controls.set_angle(Math.random() * Math.PI / 2)
    }
}

document.getElementById("randomize-offsets-button").onclick = () => {
    for(let controls of screen_controls) {
        const offset = () => (Math.random() * 2 - 1) * controls.screen.spacing
        controls.set_offset_x(offset())
        controls.set_offset_y(offset())
    }
}

document.getElementById("set-same-max-radius-button").onclick = () => {
    // find the one with the max deviation and assign it to the other one

    let avg = 0
    for(const controls of screen_controls) {
        avg += controls.screen.radius
    }
    avg /= screen_controls.length

    let radius = -1
    let delta = 0
    for(const controls of screen_controls) {
        let temp_delta = Math.abs(controls.screen.radius - avg)
        if (radius == -1 || temp_delta > delta) {
            delta = temp_delta
            radius = controls.screen.radius
        }
    }

    for(let controls of screen_controls) {
        controls.set_radius(radius)
    }
}

document.getElementById("set-same-spacing-button").onclick = () => {
    let avg = 0
    for(const controls of screen_controls) {
        avg += controls.screen.spacing
    }
    avg /= screen_controls.length

    let spacing = -1
    let delta = 0
    for(const controls of screen_controls) {
        let temp_delta = Math.abs(controls.screen.spacing - avg)
        if(spacing == -1 || temp_delta > delta) {
            delta = temp_delta
            spacing = controls.screen.spacing
        }
    }

    for(let controls of screen_controls) {
        controls.set_spacing(spacing)
    }
}

document.getElementById("save-result-button").onclick = () => {
    var a = document.createElement("a");
    a.href = canvas.toDataURL("image/png", 1.0);
    a.download = "canvas.png";
    a.click();
}

create_screen("cyan", "#00ffff")
create_screen("magenta", "#ff00ff")
create_screen("yellow", "#ffff00")
create_screen("black", "#000000")
build_screen_list()
redraw_all()
