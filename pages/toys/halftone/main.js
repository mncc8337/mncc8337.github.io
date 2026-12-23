const transparent_background_checkbox = document.getElementById("transparent-background-checkbox")
const config_field = document.getElementById("config-field")
const screen_list = document.getElementById("screen-list")

const canvas = document.getElementById("canvas")
const ctx = canvas.getContext("2d")

var image = new Image()
const image_canvas = document.getElementById("image-canvas")
const image_ctx = image_canvas.getContext("2d")

let screens = []
let current_selected_idx = -1
let current_selected_field = null

let image_scale = 1.0

function hash() {
    return 'xxxxxxxx'
    .replace(/[xy]/g, function (c) {
        const r = Math.random() * 16 | 0, 
            v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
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

    draw(ctx, image_data) {
        const cos = Math.cos(this.angle);
        const sin = Math.sin(this.angle);

        ctx.beginPath()

        if(this.fill == "magenta") {
            ctx.fillStyle = "#ff00ff"
        } else if(this.fill == "cyan") {
            ctx.fillStyle = "#00ffff"
        } else if(this.fill == "yellow") {
            ctx.fillStyle = "#ffff00"
        } else {
            ctx.fillStyle = "#000000"
        }

        // side = (dots - 1) * spacing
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
                let x = this.spacing * (cos * col - sin * row) + this.offset_x + canvas.width / 2
                let y = this.spacing * (sin * col + cos * row) + this.offset_y + canvas.height / 2
                let radius = this.radius

                if(image_data) {
                    const diameter = radius * 2

                    let red = 0
                    let green = 0
                    let blue = 0
                    let pixel_num = 0

                    const sx = Math.max(0, Math.min(canvas.width - diameter, Math.floor(x - radius)));
                    const sy = Math.max(0, Math.min(canvas.height - diameter, Math.floor(y - radius)));

                    for(var dx = sx; dx < sx + diameter && dx < canvas.width; dx += 1) {
                        for(var dy = sy; dy < sy + diameter && dy < canvas.height; dy += 1) {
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

                    // convert to cmyk
                    let key = 1 - Math.max(red, green, blue)
                    let cyan = 0
                    let magenta = 0
                    let yellow = 0

                    if(key > 0) {
                        cyan = (1 - red - key) / (1 - key)
                        magenta = (1 - green - key) / (1 - key)
                        yellow = (1 - blue - key) / (1 - key)
                    }

                    let percentage = 0

                    if(this.fill == "cyan") {
                        percentage = cyan
                    } else if(this.fill == "magenta") {
                        percentage = magenta
                    } else if(this.fill == "yellow") {
                        percentage = yellow
                    } else {
                        percentage = key
                    }

                    // area = pi * radius ** 2
                    // so to set the area to cover percentage %
                    // we multiply the radius by sqrt(percentage)
                    radius *= Math.sqrt(percentage)
                }

                ctx.moveTo(x, y)
                ctx.arc(x, y, radius, 0, 2 * Math.PI)
            }
        }

        ctx.fill()
        ctx.closePath()
    }
}

function redraw_all() {
    ctx.reset()

    if(!transparent_background_checkbox.checked) {
        ctx.fillStyle = "#ffffff"
        ctx.fillRect(0, 0, canvas.width, canvas.height)
    }

    ctx.globalCompositeOperation = "multiply"

    let image_data = image_ctx.getImageData(0, 0, image_canvas.width, image_canvas.height).data
    for(let screen of screens) {
        if(!screen.enable) continue
        screen.draw(ctx, image_data)
    }
}

function create_controls(screen) {
    let controls_container = document.createElement("fieldset")
    controls_container.style = "display: inline-block"

    let legend = document.createElement("legend")
    legend.innerHTML = screen.fill
    controls_container.appendChild(legend)

    function create_slider(label_str, min, max, value, step) {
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

        slider.addEventListener("input", () => {
            value_label.innerHTML = slider.value
        })

        let container = document.createElement("div")
        container.appendChild(label)
        container.appendChild(slider)
        container.appendChild(value_label)

        controls_container.appendChild(container)

        return slider
    }

    function create_checkbox(label_str, default_val) {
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
        controls_container.appendChild(container)

        return checkbox
    }

    const enable_box = create_checkbox("enable", true)
    enable_box.addEventListener("change", () => {
        screen.enable = enable_box.checked
        redraw_all()
    })

    const offset_x_slider = create_slider("offset x", -100, 100, 0, 0.1);
    offset_x_slider.addEventListener("input", () => {
        screen.offset_x = parseFloat(offset_x_slider.value)
        redraw_all()
    })

    const offset_y_slider = create_slider("offset y", -100, 100, 0, 0.1);
    offset_y_slider.addEventListener("input", () => {
        screen.offset_y = parseFloat(offset_y_slider.value)
        redraw_all()
    })

    const angle_slider = create_slider("angle", 0.0, 45.0, 0.0, 0.01);
    angle_slider.addEventListener("input", () => {
        screen.angle = parseFloat(angle_slider.value) / 180.0 * Math.PI
        redraw_all()
    })

    const radius_slider = create_slider("max radius", 3, 10, 10, 0.1);
    radius_slider.addEventListener("input", () => {
        screen.radius = parseFloat(radius_slider.value)
        redraw_all()
    })

    const spacing_slider = create_slider("spacing", 10, 100, 20, 0.1);
    spacing_slider.addEventListener("input", () => {
        screen.spacing = parseFloat(spacing_slider.value)
        redraw_all()

        offset_x_slider.max = spacing_slider.value
        offset_x_slider.min = -spacing_slider.value
        if(offset_x_slider.value > spacing_slider.value) {
            offset_x_slider.value = offset_x_slider.max
            offset_x_slider.dispatchEvent(new Event("input"));
        }
        if(offset_x_slider.value < -spacing_slider.value) {
            offset_x_slider.value = offset_x_slider.min
            offset_x_slider.dispatchEvent(new Event("input"));
        }

        offset_y_slider.max = spacing_slider.value
        offset_y_slider.min = -spacing_slider.value
        if(offset_y_slider.value > spacing_slider.value) {
            offset_y_slider.value = offset_y_slider.max
            offset_y_slider.dispatchEvent(new Event("input"));
        }
        if(offset_y_slider.value < -spacing_slider.value) {
            offset_y_slider.value = offset_y_slider.min
            offset_y_slider.dispatchEvent(new Event("input"));
        }

        radius_slider.max = spacing_slider.value / 2
        if(radius_slider.value >= spacing_slider.value / 2) {
            radius_slider.value = radius_slider.max
            radius_slider.dispatchEvent(new Event("input"));
        }
    })

    screen.ui = {
        enable: enable_box,
        offset_x: offset_x_slider,
        offset_y: offset_y_slider,
        angle: angle_slider,
        radius: radius_slider,
        spacing: spacing_slider,
    }

    screen.controls = controls_container
    return controls_container
}

function create_screen(fill) {
    let screen = new Screen(fill)
    create_controls(screen)
    screens.push(screen)
    return screen
}

function set_config_field(screen) {
    // clear children
    while(config_field.firstChild)
        config_field.removeChild(config_field.lastChild);

    config_field.appendChild(screen.controls)
}

function build_screen_list() {
    // clear children
    while(screen_list.firstChild)
        screen_list.removeChild(screen_list.lastChild);

    for(const screen of screens) {
        let container = document.createElement("div")

        let hashn = hash()

        let field = document.createElement("input")
        field.type = "radio"
        field.name = "screen-select"
        field.id = hashn

        let label = document.createElement("label")
        label.innerHTML = screen.fill
        label.htmlFor = hashn

        field.addEventListener("change", () => {
            // find current idx
            for(var i = 0; i < screens.length; i++) {
                if(screens[i] == screen) {
                    current_selected_idx = i
                    break
                }
            }
            current_selected_field = container
            set_config_field(screen)
        })

        container.appendChild(field)
        container.appendChild(label)
        screen_list.appendChild(container)
    }
}

transparent_background_checkbox.addEventListener("change", redraw_all)

image.addEventListener("load", () => {
    image_canvas.width = image.width
    image_canvas.height = image.height
    canvas.width = image.width * image_scale
    canvas.height = image.height * image_scale

    image_ctx.reset()
    image_ctx.drawImage(image, 0, 0, image.width, image.height);
    redraw_all();
})

const file_picker_button = document.getElementById("file-picker-button")
file_picker_button.addEventListener("change", e => {
    var file = e.target.files[0]
    var reader = new FileReader()
    reader.readAsDataURL(file)

    reader.onload = re => {
        image.src = re.target.result
    }
})

const image_scale_slider = document.getElementById("image-scale-slider")
const image_scale_slider_value = document.getElementById("image-scale-slider-value")
image_scale_slider.addEventListener("input", () => {
    image_scale_slider_value.innerHTML = image_scale_slider.value
    image_scale = parseFloat(image_scale_slider.value)
    canvas.width = image_canvas.width * image_scale
    canvas.height = image_canvas.height * image_scale
    redraw_all()
})

const randomize_angles_button = document.getElementById("randomize-angles-button")
randomize_angles_button.addEventListener("click", () => {
    for (let screen of screens) {
        screen.ui.angle.value = (Math.random() * 45).toFixed(2)
        screen.ui.angle.dispatchEvent(new Event("input"))
    }
})

const randomize_offsets_button = document.getElementById("randomize-offsets-button")
randomize_offsets_button.addEventListener("click", () => {
    for (let screen of screens) {
        const offset = () => ((Math.random() * 2 - 1) * screen.spacing).toFixed(2)
        screen.ui.offset_x.value = offset()
        screen.ui.offset_x.dispatchEvent(new Event("input"))
        screen.ui.offset_y.value = offset()
        screen.ui.offset_y.dispatchEvent(new Event("input"))
    }
})

const set_same_max_radius_button = document.getElementById("set-same-max-radius-button")
set_same_max_radius_button.addEventListener("click", () => {
    // find the one with the max deviation and assign it to the other one

    let avg = 0
    for (let screen of screens) {
        avg += screen.radius
    }
    avg /= screens.length

    let radius = -1
    let delta = 0
    for (let screen of screens) {
        let temp_delta = Math.abs(screen.radius - avg)
        if (radius == -1 || temp_delta > delta) {
            delta = temp_delta
            radius = screen.radius
        }
    }

    for (let screen of screens) {
        screen.ui.radius.value = Math.min(radius, screen.spacing / 2)
        screen.ui.radius.dispatchEvent(new Event("input"))
    }
})

const set_same_spacing_button = document.getElementById("set-same-spacing-button")
set_same_spacing_button.addEventListener("click", () => {
    let avg = 0
    for (let screen of screens) {
        avg += screen.spacing
    }
    avg /= screens.length

    let spacing = -1
    let delta = 0
    for (let screen of screens) {
        let temp_delta = Math.abs(screen.spacing - avg)
        if (spacing == -1 || temp_delta > delta) {
            delta = temp_delta
            spacing = screen.spacing
        }
    }

    for (let screen of screens) {
        screen.ui.spacing.value = spacing
        screen.ui.spacing.dispatchEvent(new Event("input"))
    }
})

create_screen("cyan")
create_screen("magenta")
create_screen("yellow")
create_screen("black")
build_screen_list()
redraw_all()
