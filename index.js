const express = require('express');
const session = require('express-session');
const passport = require('passport');
const app = express();
const { Sequelize, DataTypes } = require('sequelize');

const db = new Sequelize('shopping_list', 'postgres', '123', {
    host: 'localhost',
    port: 5432,
    dialect: 'postgres',
});

const Product = db.define('Product', {
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    status: {
        type: DataTypes.ENUM('planned', 'purchased', 'absent'),
        defaultValue: 'planned',
        allowNull: false,
    },
    user: {
        type: DataTypes.STRING,
        allowNull: false,
    }
});

const User = db.define('User', {
    username: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false
    }
});

User.hasMany(Product, { foreignKey: 'user', sourceKey: 'username' });
Product.belongsTo(User, { foreignKey: 'user', targetKey: 'username' });

db.sync({ alter: true });

db.authenticate()
    .then(() => console.log('Database connected...'))
    .catch(err => console.log('Error: ' + err) )


app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.set('trust proxy', 1);


app.use(session({
    secret: 'keyboard cat',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: false, 
        maxAge: 24 * 60 * 60 * 1000,
        httpOnly: true,
        sameSite: 'lax'
    }
}));


app.use(passport.initialize());
app.use(passport.session());

var LocalStrategy = require('passport-local');

passport.use(new LocalStrategy(async function verify(username, password, cb) {
    try {
        const user = await User.findOne({ where: { username } });

        if (!user || user.password !== password) {
            return cb(null, false, { message: 'Неверное имя пользователя или пароль' });
        }

        return cb(null, user); 
    } catch (err) {
        return cb(err);
    }
}));

passport.serializeUser(function(user, cb) {
    process.nextTick(function() {
        cb(null, { id: user.username, username: user.username });
    });
});

passport.deserializeUser(function(user, cb) {
    process.nextTick(function() {
        return cb(null, user);
    });
});

function auth(req, res, next) {
    if (req.isAuthenticated()) {
        return next();
    }
    if (req.path.startsWith('/api/')) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    res.redirect('/login');
}

app.get('/registry', function(req, res) {
    res.render('registry', { error: null });
});

app.post('/registry', async function(req, res) {
    const { username, password } = req.body;

    try {
        
        const existingUser = await User.findOne({ where: { username } });

        if (existingUser) {
            return res.render('registry', { error: 'Пользователь уже существует' });
        }

        await User.create({ username, password }); 
        res.redirect('/login');
    } catch (err) {
        res.render('registry', { error: 'Ошибка регистрации: ' + err.message });
    }
});


app.get('/login', function(req, res) {
    res.render('login');
});

app.post('/login', passport.authenticate('local', {
    successRedirect: '/',
    failureRedirect: '/login?error=1',
    failureFlash: false
}));


app.get('/api/products', auth, async function(req, res) {
    try {
        const user = req.user.username;
        const planned = await Product.findAll({ where: { user: user, status: 'planned' } });
        const purchased = await Product.findAll({ where: { user: user, status: 'purchased' } });
        const absent = await Product.findAll({ where: { user: user, status: 'absent' } });
        res.json({ planned, purchased, absent });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/users', auth, async function(req, res) {
    try {
        const user = req.user.username;
        const allUsers = await User.findAll({ 
            attributes: ['username'], 
            where: { username: { [Sequelize.Op.ne]: user } } 
        });
        res.json({ users: allUsers });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/current-user', auth, async function(req, res) {
    res.json({ username: req.user.username });
});

app.post('/api/products', auth, async function(req, res) {
    try {
        const name = req.body.name;
        const user = req.user.username;
        if (name) {
            const product = await Product.create({ name, user, status: 'planned' });
            res.json({ product });
        } else {
            res.status(400).json({ error: 'Name is required' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/products/:id/move', auth, async function(req, res) {
    try {
        const user = req.user.username;
        const productId = req.params.id;
        const newStatus = req.body.status;
        
        if (!['planned', 'purchased', 'absent'].includes(newStatus)) {
            return res.status(400).json({ error: 'Invalid status' });
        }
        
        const product = await Product.findOne({ where: { id: productId, user: user } });
        if (product) {
            product.status = newStatus;
            await product.save();
            res.json({ product });
        } else {
            res.status(404).json({ error: 'Product not found' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/products', auth, async function(req, res) {
    try {
        const user = req.user.username;
        await Product.destroy({ where: { user: user } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/transfer-list', auth, async function(req, res) {
    try {
        const user = req.user.username;
        const targetUser = req.body.targetUser;
        
        if (!targetUser) {
            return res.status(400).json({ error: 'Target user is required' });
        }
        
        const products = await Product.findAll({ where: { user: user, status: 'planned' } });
        for (const product of products) {
            await Product.create({ 
                name: product.name, 
                user: targetUser, 
                status: 'planned' 
            });
        }
        res.json({ success: true, count: products.length });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


app.post('/logout', function(req, res, next) {
    req.logout(function(err) {
        if (err) {
            return next(err);
        }
        res.redirect('/login');
    });
});

app.get('/', auth, async function(req, res) {
    try {
        const user = req.user.username;
        const planned = await Product.findAll({ where: { user: user, status: 'planned' } });
        const purchased = await Product.findAll({ where: { user: user, status: 'purchased' } });
        const absent = await Product.findAll({ where: { user: user, status: 'absent' } });
        const allUsers = await User.findAll({ 
            attributes: ['username'], 
            where: { username: { [Sequelize.Op.ne]: user } } 
        });
        
        res.render('index', {
            currentUser: user,
            planned: planned,
            purchased: purchased,
            absent: absent,
            users: allUsers
        });
    } catch (error) {
        res.status(500).send('Ошибка загрузки данных: ' + error.message);
    }
});

app.post('/products', auth, async function(req, res) {
    try {
        const name = req.body.name;
        const user = req.user.username;
        if (name) {
            await Product.create({ name, user, status: 'planned' });
            res.redirect('/');
        } else {
            res.redirect('/?error=name_required');
        }
    } catch (error) {
        res.redirect('/?error=' + encodeURIComponent(error.message));
    }
});

app.post('/products/:id/move', auth, async function(req, res) {
    try {
        const user = req.user.username;
        const productId = req.params.id;
        const newStatus = req.body.status;
        
        if (!['planned', 'purchased', 'absent'].includes(newStatus)) {
            return res.redirect('/?error=invalid_status');
        }
        
        const product = await Product.findOne({ where: { id: productId, user: user } });
        if (product) {
            product.status = newStatus;
            await product.save();
            res.redirect('/');
        } else {
            res.redirect('/?error=product_not_found');
        }
    } catch (error) {
        res.redirect('/?error=' + encodeURIComponent(error.message));
    }
});

app.post('/products/clear', auth, async function(req, res) {
    try {
        const user = req.user.username;
        await Product.destroy({ where: { user: user } });
        res.redirect('/');
    } catch (error) {
        res.redirect('/?error=' + encodeURIComponent(error.message));
    }
});

app.post('/transfer-list', auth, async function(req, res) {
    try {
        const user = req.user.username;
        const targetUser = req.body.targetUser;
        
        if (!targetUser) {
            return res.redirect('/?error=target_user_required');
        }
        
        const products = await Product.findAll({ where: { user: user, status: 'planned' } });
        for (const product of products) {
            await Product.create({ 
                name: product.name, 
                user: targetUser, 
                status: 'planned' 
            });
        }
        res.redirect('/?success=list_transferred&count=' + products.length);
    } catch (error) {
        res.redirect('/?error=' + encodeURIComponent(error.message));
    }
});


app.listen(3000, () => {
    console.log("server started");
});