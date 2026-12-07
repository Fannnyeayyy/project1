const repo = require('./auth.repository');
const { generateToken } = require('../../utils/jwt');

const register = async (username, password, role = 'staff') => {
  const exist = await repo.findByUsername(username);
  if (exist) throw new Error('Username already exists');
  return repo.createUser(username, password, role);
};

const login = async (username, password) => {
  const user = await repo.findByUsername(username);
  if (!user) throw new Error('Username atau password salah');

  // Verifikasi password dengan bcrypt
  const isValid = await repo.verifyPassword(password, user.password);
  if (!isValid) throw new Error('Username atau password salah');

  const access_token = generateToken({
    id: user.id,
    username: user.username,
    role: user.role
  });

  return {
    access_token,
    user: { id: user.id, name: user.username, role: user.role }
  };
};

const getAllUsers = async () => await repo.findAll();
const getUserById = async (id) => {
  const user = await repo.findById(id);
  if (!user) throw new Error('User not found');
  return user;
};
// Driver yang masih memegang surat jalan aktif tidak boleh dihapus / diganti role (SJ-nya jadi tak bertuan)
const checkDriverFree = async (user, action) => {
  if (user.role !== 'driver') return;
  const { Op } = require('sequelize');
  const { DeliveryNote } = require('../../models/deliveryNote.model');
  const { ACTIVE_SJ_STATUS } = require('../../utils/tracking.util');
  const held = await DeliveryNote.findOne({ where: { driverId: user.id, status: { [Op.in]: ACTIVE_SJ_STATUS } }, attributes: ['sjNo'] });
  if (held) throw new Error(`${user.username} masih memegang ${held.sjNo}. Selesaikan, batalkan, atau ganti driver SJ itu dulu sebelum ${action}`);
};

// currentUserId = id admin yang sedang login (dari token)
const deleteUser = async (id, currentUserId) => {
  const user = await repo.findById(id);
  if (!user) throw new Error('User not found');

  if (Number(id) === Number(currentUserId)) {
    throw new Error('Tidak bisa menghapus akun sendiri');
  }
  if (user.role === 'admin' && (await repo.countAdmins()) <= 1) {
    throw new Error('Tidak bisa menghapus admin terakhir');
  }
  await checkDriverFree(user, 'menghapus akunnya');

  await repo.deleteUser(id);
  return { message: 'User deleted successfully' };
};

const updateUser = async (id, username, password, role, currentUserId) => {
  const user = await repo.findById(id);
  if (!user) throw new Error('User not found');

  // Username harus unik
  if (username && username !== user.username) {
    const exist = await repo.findByUsername(username);
    if (exist) throw new Error('Username sudah dipakai');
  }

  // Cegah admin kehilangan akses
  const turunJadiUser = user.role === 'admin' && role && role !== 'admin';
  if (turunJadiUser && Number(id) === Number(currentUserId)) {
    throw new Error('Tidak bisa mengubah role akun sendiri');
  }
  if (turunJadiUser && (await repo.countAdmins()) <= 1) {
    throw new Error('Minimal harus ada satu admin');
  }
  if (role && role !== user.role) await checkDriverFree(user, 'mengganti role-nya');

  return await repo.updateUser(id, username, password, role);
};

module.exports = { register, login, getAllUsers, getUserById, deleteUser, updateUser };