const config_field = document.getElementById("config-field")
const screen_list = document.getElementById("screen-list")
const move_down_button = document.getElementById("move-down-button")
const move_up_button = document.getElementById("move-up-button")

const canvas = document.getElementById("canvas")
const ctx = canvas.getContext("2d")

const WIDTH = 1000
const HEIGHT = 1000

let screens = []
let current_selected_idx = -1
let current_selected_field = null

class Screen {
    constructor(fill) {
        this.fill = fill
        this.alpha = 1.0
        this.offset_x = 0
        this.offset_y = 0
        this.angle = 0
        this.spacing = 20
        this.radius = 5
        this.controls = null
    }

    draw(ctx) {
        const cos = Math.cos(this.angle);
        const sin = Math.sin(this.angle);

        ctx.beginPath()
        ctx.fillStyle = this.fill
        ctx.globalAlpha = this.alpha

        // side = (dots - 1) * spacing
        // dots  = side / spacing + 1

        // use side = sqrt(WIDTH**2 + HEIGHT**2) because the screen, when rotated
        // around the canvas center, should cover all of it.
        const dots_per_line = Math.sqrt(WIDTH ** 2 + HEIGHT ** 2) / this.spacing + 1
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
                let x = this.spacing * (cos * col - sin * row) + this.offset_x + WIDTH / 2
                let y = this.spacing * (sin * col + cos * row) + this.offset_y + HEIGHT / 2

                ctx.moveTo(x, y)
                ctx.arc(x, y, this.radius, 0, 2 * Math.PI)
            }
        }

        ctx.fill()
        ctx.closePath()
    }
}

function redraw_all() {
    ctx.reset()
    for(var i = screens.length - 1; i >= 0; i--) {
        const screen = screens[i]
        screen.draw(ctx)
    }
}

function create_controls(screen) {
    let controls_container = document.createElement("fieldset")
    controls_container.style = "display: inline-block"

    let legend = document.createElement("legend")
    legend.innerHTML = screen.fill
    controls_container.appendChild(legend)

    function create_slider(label_str, min, max, value, step) {
        let slider = document.createElement("input");
        slider.type = "range"
        slider.class = "slider"
        slider.min = min
        slider.max = max
        slider.value = value
        slider.step = step

        let label = document.createElement("label");
        label.innerHTML = label_str

        controls_container.appendChild(label)
        controls_container.appendChild(slider)
        controls_container.appendChild(document.createElement("br"))

        return slider
    }

    const alpha_slider = create_slider("alpha", 0.0, 1.0, 1.0, 0.01);
    alpha_slider.addEventListener("input", () => {
        screen.alpha = parseFloat(alpha_slider.value)
        redraw_all()
    })

    const offset_x_slider = create_slider("offset x", 0, 20, 0, 1);
    offset_x_slider.addEventListener("input", () => {
        screen.offset_x = parseInt(offset_x_slider.value)
        redraw_all()
    })

    const offset_y_slider = create_slider("offset y", 0, 20, 0, 1);
    offset_y_slider.addEventListener("input", () => {
        screen.offset_y = parseInt(offset_y_slider.value)
        redraw_all()
    })

    const angle_slider = create_slider("angle", 0.0, Math.PI / 4, 0.0, 0.01);
    angle_slider.addEventListener("input", () => {
        screen.angle = parseFloat(angle_slider.value)
        redraw_all()
    })

    const radius_slider = create_slider("radius", 3, 10, 5, 1);
    radius_slider.addEventListener("input", () => {
        screen.radius = parseInt(radius_slider.value)
        redraw_all()
    })

    const spacing_slider = create_slider("spacing", 10, 50, 20, 1);
    spacing_slider.addEventListener("input", () => {
        screen.spacing = parseInt(spacing_slider.value)
        redraw_all()

        offset_x_slider.max = spacing_slider.value
        if(offset_x_slider.value > spacing_slider.value) {
            offset_x_slider.value = offset_x_slider.max
            offset_x_slider.dispatchEvent(new Event("input"));
        }

        offset_y_slider.max = spacing_slider.value
        if(offset_y_slider.value > spacing_slider.value) {
            offset_y_slider.value = offset_y_slider.max
            offset_y_slider.dispatchEvent(new Event("input"));
        }

        radius_slider.max = spacing_slider.value / 2
        if(radius_slider.value >= spacing_slider.value / 2) {
            radius_slider.value = radius_slider.max
            radius_slider.dispatchEvent(new Event("input"));
        }
    })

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

        let field = document.createElement("input")
        field.type = "radio"
        field.name = "screen-select"

        let label = document.createElement("label")
        label.innerHTML = screen.fill

        field.addEventListener("change", function() {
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

move_down_button.addEventListener("click", function() {
    if(current_selected_idx == screens.length - 1)
        return

    current_selected_field.nextSibling.after(current_selected_field)

    const tmp = screens[current_selected_idx + 1];
    screens[current_selected_idx + 1] = screens[current_selected_idx];
    screens[current_selected_idx] = tmp;
    current_selected_idx++;

    redraw_all()
})

move_up_button.addEventListener("click", function() {
    if(current_selected_idx == 0)
        return

    current_selected_field.previousSibling.before(current_selected_field)

    const tmp = screens[current_selected_idx - 1];
    screens[current_selected_idx - 1] = screens[current_selected_idx];
    screens[current_selected_idx] = tmp;
    current_selected_idx--;

    redraw_all()
})

create_screen("cyan")
create_screen("magenta")
create_screen("yellow")
create_screen("black")
build_screen_list()
redraw_all()

