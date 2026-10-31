const service = require('./auth.service');
const { logLogin } = require('../../middlewares/activityLog.middleware');

const register = async (req, res) => {
  try {
    const { username, password, role } = req.body;
    await service.register(username, password, role);
    res.json({ message: 'Register success' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

const login = async (req, res) => {
  try {
    const { username, password } = req.body;
    const result = await service.login(username, password);
    await logLogin({ userId: result.user.id, username: result.user.name, success: true, ip: req.ip });
    
    res.status(200).json({
      access_token: result.access_token,
      token_type: "bearer",
      user: result.user
    });
  } catch (err) {
    await logLogin({ username: req.body?.username, success: false, ip: req.ip });
    res.status(401).json({ message: err.message });
  }
};

const getAllUsers = async (req, res) => {
  try {
    const users = await service.getAllUsers();
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const getUserById = async (req, res) => {
  try {
    const user = await service.getUserById(req.params.id);
    res.json(user);
  } catch (err) {
    res.status(404).json({ message: err.message });
  }
};

const deleteUser = async (req, res) => {
  try {
    await service.deleteUser(req.params.id, req.user.id);
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

const updateUser = async (req, res) => {
  try {
    const { username, password, role } = req.body;
    const user = await service.updateUser(req.params.id, username, password, role, req.user.id);
    res.json({ message: 'User updated successfully', user });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

module.exports = { 
  register, 
  login, 
  getAllUsers, 
  getUserById, 
  deleteUser,
  updateUser
};