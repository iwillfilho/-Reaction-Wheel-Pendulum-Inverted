// Peças da montagem do repositório (rwp/cad), uma por vez, para o 3D do site.
// Não altera nada do CAD: usa os módulos de rwp/cad e repete só as formas que
// montagem.scad desenha em linha (rolamentos, almofadas, barra, proteção).
//
//   openscad -D 'parte="braco"' -o braco.stl rwp_partes.scad
//
// Coordenadas do CAD: origem no eixo do pivô, Z ao longo do braço em pé,
// Y ao longo do pivô (positivo para o lado da roda). O site gira o grupo
// "braço" em torno de Y (theta) e o grupo "roda" em torno do eixo do motor.

include <../../rwp/cad/derivados.scad>
use <../../rwp/cad/montagem.scad>
use <../../rwp/cad/roda.scad>
use <../../rwp/cad/braco.scad>
use <../../rwp/cad/suporte_sensores.scad>
use <../../rwp/cad/base.scad>
use <../../rwp/cad/bandeja.scad>

parte = "base";

// ---- fixas ----
if (parte == "base") base();
if (parte == "bandeja") translate([0, y_bandeja, z_base + bandeja_altura]) bandeja();
if (parte == "almofadas") {
    x_tpu = larg_cauda / 2 + tpu_esp / 2;
    for (m = [0, 1]) mirror([m, 0, 0])
        rotate([0, angulo_batente, 0])
            translate([-larg_cauda / 2 - tpu_esp, -12, (z_base + 2 - x_tpu * sin(angulo_batente)) / cos(angulo_batente)])
                cube([tpu_esp, tpu_larg, tpu_comp]);
}
if (parte == "barra") {
    translate([0, y_mancal_tras - 3, 0]) rotate([-90, 0, 0]) cylinder(d = barra_d, h = barra_comp);
    for (y = [0, -tubo_comp - colar_esp]) translate([0, y, 0]) rotate([-90, 0, 0]) cylinder(d = colar_d, h = colar_esp);
}
if (parte == "protecao") translate([-prot_larg / 2, prot_y - 1.5, z_base]) cube([prot_larg, 3, prot_alt]);

// ---- giram com o braço (theta) ----
if (parte == "braco") rotate([90, 0, 0]) braco();
if (parte == "suporte_sensores") suporte_sensores();
if (parte == "motor") motor_775();
if (parte == "sensores") sensores();
if (parte == "mpu6050") mpu6050();
if (parte == "rolamentos")
    for (y = [0, -tubo_comp + rol_esp])
        translate([0, y, 0]) rotate([90, 0, 0]) difference() { cylinder(d = rol_d, h = rol_esp); translate([0, 0, -1]) cylinder(d = barra_d, h = rol_esp + 2); }

// ---- giram com a roda (theta + phi, em torno do eixo do motor) ----
if (parte == "roda") translate([0, y_roda_frente, l_w]) rotate([90, 0, 0]) roda();
if (parte == "flange") flange();
if (parte == "parafusos_m8") parafusos_m8();
if (parte == "marca") translate([0, y_roda_frente + 0.2, l_w + r_parafusos - 7]) rotate([90, 0, 0]) cylinder(d = 5, h = 0.5);

// Medidas que o site usa para montar a cena (eco no console)
if (parte == "medidas") echo(str("MEDIDAS ", "{\"l_w\":", l_w, ",\"z_base\":", z_base, ",\"y_bandeja\":", y_bandeja,
    ",\"bandeja_altura\":", bandeja_altura, ",\"angulo_batente\":", angulo_batente, ",\"y_roda_frente\":", y_roda_frente,
    ",\"r_aleta\":", r_aleta, ",\"prot_y\":", prot_y, ",\"prot_alt\":", prot_alt, ",\"prot_larg\":", prot_larg,
    ",\"tubo_comp\":", tubo_comp, ",\"colar_esp\":", colar_esp, ",\"mancal_esp\":", mancal_esp, ",\"rol_esp\":", rol_esp,
    ",\"barra_comp\":", barra_comp, ",\"y_mancal_frente\":", y_mancal_frente, ",\"y_mancal_tras\":", y_mancal_tras,
    ",\"h_pivo\":", h_pivo, ",\"base_x\":", base_x, ",\"base_y_frente\":", base_y_frente, ",\"base_y_tras\":", base_y_tras,
    ",\"y_roda\":", y_roda, ",\"esp_roda\":", esp_roda, ",\"esp_braco\":", esp_braco, ",\"cauda\":", cauda, "}"));
