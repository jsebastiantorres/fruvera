// importamos la database
import { db } from "../prisma/db.ts";

// REGISTRO
// obtener estados
export async function getAllEstados() {
  return db.orm.public.EstadoUsuario.select(
    "id",
    "nombre",
    "descripcion",
  ).all();
}

// obtener roles
export async function getAllRoles() {
  return db.orm.public.Rol.select("id", "nombre", "descripcion").all();
}

// obtener rol usuario
export async function getRolUsuario() {
  return db.orm.public.Rol.select("id", "nombre")
    .where({ nombre: "usuario" })
    .first();
}

// CREAR el colaborador
// export async function createColaborador(objColaborador) {
//   return db.orm.public.Colaborador.create(objColaborador);
// }

// CREAR el colaborador y usuario
export async function createColaboradorUsuario(objColaboradorUsuario) {
  return await db.transaction(async (tx) => {
    console.log("entrandodo a repository createColaboradorUsuario");

    // 1 validar que no exista el colaborador
    const existeColaborador = await tx.orm.public.Colaborador.where({
      documento: objColaboradorUsuario.documento,
    }).first();

    console.log(existeColaborador);

    // 2 validar que no exista el usuario
    const existeUsuario = await tx.orm.public.Usuario.where({
      usuario: objColaboradorUsuario.usuario,
    }).first();

    if (existeColaborador) {
      throw new Error(
        "Ya existe un usuario registrado con ese número de documento",
      );
    }

    if (existeUsuario) {
      throw new Error("El nombre de usuario ya está en uso, elige otro");
    }

    // 3. crear colaborador
    const colaborador = {
      nombres: objColaboradorUsuario.nombres,
      apellidos: objColaboradorUsuario.apellidos,
      documento: objColaboradorUsuario.documento,
      telefono: objColaboradorUsuario.telefono,
    };

    const colaboradorCreado =
      await tx.orm.public.Colaborador.create(colaborador);

    // 4. crear usuario
    const usuario = {
      usuario: objColaboradorUsuario.usuario,
      hashPassword: objColaboradorUsuario.hashPassword,
      estadoUsuarioId: objColaboradorUsuario.estadoUsuarioId,
      rolId: objColaboradorUsuario.rolId,
      colaboradorId: colaboradorCreado.id,
    };

    const usuarioCreado = await tx.orm.public.Usuario.create(usuario);

    console.log(`colaborador ${colaboradorCreado.id}`);
    console.log(`usuario ${usuarioCreado.id}`);

    return { usuario: usuarioCreado.usuario };
  });
}

// CREAR el usuario
export async function createUsuario(objUsuario) {
  return db.orm.public.Usuario.create(objUsuario);
}

// VERIFICAR si el usuario existe
export async function existUsuario(usuario) {
  return db.orm.public.Usuario.where({ usuario: usuario }).first();
}

// VERIFICAR si el documento existe
export async function existDocumento(documento) {
  return db.orm.public.Colaborador.where({ documento: documento }).first();
}

// LOGIN
// obtener usuario
export async function getUsuarioLogin(usuario) {
  return db.orm.public.Usuario.where({ usuario: usuario }).first();
}

// FUNCIONES ADMINISTRADOR
// resetear contraseña
export async function resetPassword(usuario, nueva_password) {
  return db.orm.public.Usuario.where({ usuario: usuario }).update({
    hashPassword: nueva_password,
  });
}

// cambiar estado
export async function changeEstado(usuario, nuevoEstado) {
  return db.orm.public.Usuario.where({ usuario: usuario }).update({
    estadoUsuarioId: nuevoEstado,
  });
}
