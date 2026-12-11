// import bcryptjs
import bcrypt from "bcryptjs";

// import pool para session
import { pool } from "../db/pool.js";

// import de repository
import {
  getAllRoles,
  getAllEstados,
  getRolUsuario,
  // createColaborador,
  createUsuario,
  getUsuarioLogin,
  resetPassword,
  changeEstado,
  createColaboradorUsuario,
} from "../repositories/autenticacion.repository.js";

// CONTROLLER SECUNDARIOS NECESARIOS
// Obtener roles
export const obtenerRoles = async (req, res) => {
  console.log("obteniendo roles");
  try {
    const roles = await getAllRoles();
    console.log(roles);

    res.status(200).json({ message: "Roles", roles: roles });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Obtener estados
export const obtenerEstados = async (req, res) => {
  console.log("obteniendo estados");
  try {
    const estados = await getAllEstados();
    console.log(estados);
    res.status(200).json({ message: "Estados", estados: estados });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// INICIAR SESION
export const iniciarSesion = async (req, res) => {
  console.log("iniciar sesion");
  const { usuario, password } = req.body;
  try {
    // obtener usuario de db
    const obtenerUsuarioLogin = await getUsuarioLogin(usuario);

    if (!obtenerUsuarioLogin || obtenerUsuarioLogin.estadoUsuarioId != 1) {
      return res.status(404).json({ message: "credenciales inválidas" });
    }

    // verificar password
    const validacionDePassword = await bcrypt.compare(
      password,
      obtenerUsuarioLogin.hashPassword,
    );

    console.log(`validacionDePassword ${validacionDePassword}`);

    // validación password
    if (!validacionDePassword) {
      return res.status(404).json({ error: "Caredenciales inválidas" });
    }

    // SESSION
    // Regenerar el ID sesion al iniciar session (evita: "session fixation")
    req.session.regenerate(async (err) => {
      if (err) {
        return res.status(500).json({ error: "Error de sesion" });
      }

      try {
        const { rows } = await pool.query(
          `INSERT INTO historial_sesion (usuario_id, inicio, fin, ip)
       VALUES ($1, now(), $2, $3)
       RETURNING id`,
          [obtenerUsuarioLogin.id, req.session.cookie.expires, req.ip],
        );

        // guardar solo lo necesario
        req.session.usuario = {
          id: obtenerUsuarioLogin.id,
          rol: obtenerUsuarioLogin.rolId,
          histId: rows[0].id,
        };

        console.log("Session Usuario", req.session.usuario);

        req.session.save(() => res.json({ message: "sesion iniciada" }));
      } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Error de sesión" });
      }
    });

    // res.status(200).json({ message: "bienvenido" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// SOLO ADMINISTRADORES
// Crear Usuario
export const registrarUsuario = async (req, res) => {
  try {
    console.log("entrando al controlador de registro");

    const { nombres, apellidos, documento, telefono, password } = req.body;
    
    // convertir usuario en minuscula para evitar duplicados
    const { usuario } = req.body;

    const usuarioMinuscula = usuario.trim().toLowerCase()  

    // hasheo de contraseña
    const hashPassword = await bcrypt.hash(password, 10);

    // estado activo por default id=1 "activo"
    const estados = await getAllEstados();

    const estadoActivo = estados.find((e) => e.id === 1);

    // rol usuario por default
    const rol = await getRolUsuario();

    // crear el nuevo colaborador en tabla colaborador y retornar el id
    // crear el colaborador
    const nuevoColaborador = {
      nombres: nombres,
      apellidos: apellidos,
      documento: documento,
      telefono: telefono,
      usuario: usuarioMinuscula,
      hashPassword: hashPassword,
      estadoUsuarioId: estadoActivo.id,
      rolId: rol.id,
    };

    // obtener colaborador_id
    const colaboradorCreado = await createColaboradorUsuario(nuevoColaborador);

    // confirmar en consola la creacion de colaborador y usuario
    console.log(
      `${colaboradorCreado.id}, estado: ${estadoActivo.id}, rol: ${[rol.id, rol.nombre]}`,
    );

    res.status(200).json({
      usuario: colaboradorCreado.usuario,
    });
  } catch (error) {
    res.status(409).json({ message: error.message });
  }
};

// RESETEAR CONTRASEÑA (solo administradores)
export const resetearPassword = async (req, res) => {
  const { usuario, nueva_password } = req.body;

  try {
    const obtenerUsuario = await getUsuarioLogin(usuario);
    console.log(obtenerUsuario);

    // validacion de existencia, estado o rol
    if (
      !obtenerUsuario ||
      obtenerUsuario.estadoUsuarioId != 1 ||
      obtenerUsuario.rolId == 1
    ) {
      return res.status(401).json({
        message:
          "No tiene permiso para esta operación, contacte al adminstrador del sistema",
      });
    }

    const passwordHashed = await bcrypt.hash(nueva_password, 10);
    const reseteoPassword = await resetPassword(usuario, passwordHashed);

    res.status(200).json({ message: "proceso completado" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// CAMBIAR ESTADO (solo administradores)
export const cambiarEstado = async (req, res) => {
  const { usuario } = req.body;

  try {
    console.log(usuario);
    // buscar y actualizar el estado del usuario
    const usuarioEncontrado = await getUsuarioLogin(usuario);
    console.log(usuarioEncontrado);

    if (!usuarioEncontrado) {
      return res.status(401).json({ message: "no se encuentra el usuario" });
    }

    if (usuarioEncontrado.rolId === 1) {
      return res.status(401).json({ message: "no autorizado" });
    }

    // de activo a inactivo
    if (usuarioEncontrado.estadoUsuarioId == 1) {
      let nuevoEstado = 2;
      const actualizarEstado = await changeEstado(
        usuarioEncontrado.usuario,
        nuevoEstado,
      );
      return res.status(200).json({ message: "se ha 'inactivado' el usuario" });
    }

    // de inactivo a activo
    if (usuarioEncontrado.estadoUsuarioId != 1) {
      let nuevoEstado = 1;
      const actualizarEstado = await changeEstado(
        usuarioEncontrado.usuario,
        nuevoEstado,
      );
      return res.status(200).json({ message: "se ha 'activado' el usuario" });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
